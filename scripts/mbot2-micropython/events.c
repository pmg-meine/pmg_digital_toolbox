// One VM and heap. Only Python's per-thread state, the tracing cursor and
// the execution stacks change when switching between event registrations.
#include <emscripten/fiber.h>
#include "py/runtime.h"
#include "py/gc.h"
#include "py/stackctrl.h"
#include "events.h"

enum { MAX_EVENTS = 16, SLICES_PER_TICK = 8, SLICE_BUDGET = 1000 };
typedef enum { IDLE, READY, RUNNING, SUSPENDED, FAILED } phase_t;

typedef struct {
    mp_obj_t function;
    int mask;
    phase_t phase;
    double deadline;
    mp_state_thread_t thread;
    mp_code_state_t *frame;
    int line;
    emscripten_fiber_t fiber;
    mp_obj_t python[8192];
    uint8_t stack[192 * 1024] __attribute__((aligned(16)));
    uint8_t spill[256 * 1024] __attribute__((aligned(16)));
} handler_t;

static handler_t handlers[MAX_EVENTS];
static int count;
static handler_t *active;
static int budget = SLICE_BUDGET;
static emscripten_fiber_t scheduler;
static uint8_t scheduler_spill[64 * 1024];
static mp_state_thread_t main_thread;

mp_obj_t register_event(mp_obj_t function, mp_obj_t mask) {
    if (active) {
        mp_raise_ValueError(MP_ERROR_TEXT("Ereignisse vor dem Start registrieren"));
    }
    if (count == MAX_EVENTS) {
        mp_raise_ValueError(MP_ERROR_TEXT("Maximal 16 Ereignisse pro Programm"));
    }
    if (!mp_obj_is_callable(function)) {
        mp_raise_TypeError(MP_ERROR_TEXT("Ereignis erwartet eine Funktion"));
    }
    int input = mp_obj_get_int(mask);
    handler_t *handler = &handlers[count++];
    handler->function = function;
    handler->mask = input;
    handler->phase = input ? IDLE : READY;
    return function;
}

// The port already scans the running thread. Other fibers hold roots in
// three different places: Python frames, the C stack and spilled Wasm locals.
static void scan_range(void *begin, void *end) {
    gc_collect_root(begin, ((uint8_t *)end - (uint8_t *)begin) / sizeof(void *));
}

void collect_events(void) {
    if (active) {
        scan_range(&main_thread, &main_thread + 1);
    }
    for (int i = 0; i < count; ++i) {
        handler_t *h = &handlers[i];
        gc_collect_root((void **)&h->function, 1);
        if (h->phase == SUSPENDED) {
            scan_range(&h->thread, &h->thread + 1);
            scan_range(h->python, h->thread.pystack_cur);
            scan_range(h->fiber.stack_ptr, h->fiber.stack_base);
            scan_range(h->spill, h->fiber.asyncify_data.stack_ptr);
        }
    }
}

void suspend_task(double deadline) {
    budget = SLICE_BUDGET;
    if (!active) {
        int line = current_line();
        do {
            next_tick(&line, 1, false);
        } while (read_input(5) + 1e-9 < deadline);
        return;
    }
    active->deadline = deadline;
    active->line = current_line();
    active->phase = SUSPENDED;
    emscripten_fiber_swap(&active->fiber, &scheduler);
}

void poll_vm(void) {
    if (--budget == 0) {
        suspend_task(0);
    }
}

static void invoke(void *arg) {
    handler_t *h = arg;
    mp_stack_ctrl_init();
    mp_stack_set_limit(96 * 1024);
    mp_pystack_init(h->python, h->python + MP_ARRAY_SIZE(h->python));
    mp_globals_set(main_thread.dict_globals);
    mp_locals_set(main_thread.dict_locals);
    nlr_buf_t nlr;
    if (nlr_push(&nlr) == 0) {
        mp_call_function_0(h->function);
        nlr_pop();
        h->phase = IDLE;
    } else {
        report_exception(nlr.ret_val, h - handlers + 1);
        h->phase = FAILED;
    }
    // A subsequent edge starts a fresh fiber. Never rewind a finished call.
    emscripten_fiber_swap(&h->fiber, &scheduler);
}

static void run_slice(handler_t *h) {
    if (h->phase == READY) {
        emscripten_fiber_init(&h->fiber, invoke, h, h->stack, sizeof(h->stack), h->spill, sizeof(h->spill));
        h->thread = (mp_state_thread_t){0};
        h->frame = NULL;
    }
    active = h;
    h->phase = RUNNING;
    mp_state_ctx.thread = h->thread;
    user_frame = h->frame;
    budget = SLICE_BUDGET;
    emscripten_fiber_swap(&scheduler, &h->fiber);
    h->thread = mp_state_ctx.thread;
    h->frame = user_frame;
    mp_state_ctx.thread = main_thread;
    user_frame = NULL;
    active = NULL;
}

// Sample edges once before any handler runs. An active listener deliberately
// misses a new press, including on the tick when its sleep expires.
static void dispatch(int pressed) {
    for (int i = 0; i < count; ++i) {
        handler_t *h = &handlers[i];
        if (h->phase == IDLE && (pressed & h->mask)) {
            h->phase = READY;
        }
    }
}

void run_events(void) {
    if (!count) {
        return;
    }
    main_thread = mp_state_ctx.thread;
    emscripten_fiber_init_from_current_context(&scheduler, scheduler_spill, sizeof(scheduler_spill));
    bool listening = false;
    for (int i = 0; i < count; ++i) {
        listening |= handlers[i].mask != 0;
    }
    int cursor = 0;
    int previous = 0;
    int lines[MAX_EVENTS] = {0};
    for (;;) {
        int down = read_input(27);
        dispatch(down & ~previous);
        previous = down;

        // At most one turn each. Continue at the first unvisited slot if
        // the tick budget runs out, even with perpetually busy handlers.
        double now = read_input(5);
        int slices = 0;
        for (int n = 0; n < count && slices < SLICES_PER_TICK; ++n) {
            int index = cursor;
            cursor = (cursor + 1) % count;
            handler_t *h = &handlers[index];
            if (h->phase == IDLE || (h->phase == SUSPENDED && h->deadline > now + 1e-9)) {
                continue;
            }
            run_slice(h);
            if (h->phase == FAILED) {
                return;
            }
            ++slices;
            lines[index] = h->phase == SUSPENDED ? h->line : 0;
        }
        bool waiting = true;
        for (int i = 0; i < count; ++i) {
            waiting &= handlers[i].phase == IDLE;
        }
        if (waiting && !listening) {
            return;
        }
        next_tick(lines, count, waiting);
    }
}
