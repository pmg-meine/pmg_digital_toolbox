// Adapted from MicroPython ports/webassembly/main.c (MIT, see bundled notices).
#include <emscripten.h>
#include <string.h>
#include "py/compile.h"
#include "py/bc.h"
#include "py/objfun.h"
#include "py/gc.h"
#include "py/runtime.h"
#include "py/stackctrl.h"
#include "events.h"

// Fixed numeric I/O and bounded UTF-8 output are the only host capabilities.
EM_JS(double, read_input, (int key), { return Module['readInput'](key); });
EM_JS(void, write_output, (int key, double value), { Module['writeOutput'](key, value); });
EM_JS(void, send_text, (int channel, const char *s, size_t n), {
    Module['sendText'](channel, HEAPU8.subarray(s, s + n));
});
EM_ASYNC_JS(void, next_tick, (const int *lines, int count, int waiting), {
    await Module['nextTick'](HEAP32.slice(lines >> 2, (lines >> 2) + count), !!waiting);
});

static bool tracing;
static qstr user_file;
mp_code_state_t *user_frame;
mp_vm_return_kind_t inner_execute_bytecode(mp_code_state_t *state, volatile mp_obj_t inject_exc);

mp_vm_return_kind_t mp_execute_bytecode(mp_code_state_t *state, volatile mp_obj_t inject_exc) {
    if (!user_file || state->fun_bc->context->constants.source_file != user_file) {
        return inner_execute_bytecode(state, inject_exc);
    }
    mp_code_state_t *caller = user_frame;
    user_frame = state;
    mp_vm_return_kind_t result = inner_execute_bytecode(state, inject_exc);
    user_frame = caller;
    return result;
}

// Decode only on an existing yield, following MicroPython py/vm.c's
// traceback lookup (MIT). Skip the function name and argument qstrs.
int current_line(void) {
    if (!user_frame) {
        return 0;
    }
    const byte *ip = user_frame->fun_bc->bytecode;
    MP_BC_PRELUDE_SIG_DECODE(ip);
    MP_BC_PRELUDE_SIZE_DECODE(ip);
    const byte *line_info_top = ip + n_info;
    const byte *bytecode_start = line_info_top + n_cell;
    for (size_t i = 0; i < 1 + n_pos_args + n_kwonly_args; ++i) {
        ip = mp_decode_uint_skip(ip);
    }
    return mp_bytecode_get_source_line(ip, line_info_top, user_frame->ip - bytecode_start);
}

static mp_obj_t step(mp_obj_t deadline) {
    suspend_task(mp_obj_get_float(deadline));
    return mp_const_none;
}
static mp_obj_t read_pin(mp_obj_t key) {
    return mp_obj_new_float(read_input(mp_obj_get_int(key)));
}
static mp_obj_t write_pin(mp_obj_t key, mp_obj_t value) {
    write_output(mp_obj_get_int(key), mp_obj_get_float(value));
    return mp_const_none;
}
static mp_obj_t display(mp_obj_t text) {
    size_t len;
    const char *s = mp_obj_str_get_data(text, &len);
    send_text(2, s, len);
    return mp_const_none;
}
static MP_DEFINE_CONST_FUN_OBJ_1(step_obj, step);
static MP_DEFINE_CONST_FUN_OBJ_2(register_obj, register_event);
static MP_DEFINE_CONST_FUN_OBJ_1(read_obj, read_pin);
static MP_DEFINE_CONST_FUN_OBJ_2(write_obj, write_pin);
static MP_DEFINE_CONST_FUN_OBJ_1(display_obj, display);
static const mp_rom_map_elem_t pins[] = {
    { MP_ROM_QSTR(MP_QSTR___name__), MP_ROM_QSTR(MP_QSTR__robot) },
    { MP_ROM_QSTR(MP_QSTR_register), MP_ROM_PTR(&register_obj) },
    { MP_ROM_QSTR(MP_QSTR_step), MP_ROM_PTR(&step_obj) },
    { MP_ROM_QSTR(MP_QSTR_read), MP_ROM_PTR(&read_obj) },
    { MP_ROM_QSTR(MP_QSTR_write), MP_ROM_PTR(&write_obj) },
    { MP_ROM_QSTR(MP_QSTR_display), MP_ROM_PTR(&display_obj) },
};
static MP_DEFINE_CONST_DICT(pin_dict, pins);
const mp_obj_module_t robot_module = {
    .base = { &mp_type_module }, .globals = (mp_obj_dict_t *)&pin_dict,
};
MP_REGISTER_MODULE(MP_QSTR__robot, robot_module);

static int channel;
mp_uint_t mp_hal_stdout_tx_strn(const char *s, size_t n) {
    send_text(channel, s, n);
    return n;
}

static void scan(void *begin, void *end) {
    gc_collect_root(begin, (void **)end - (void **)begin + 1);
}
void gc_collect(void) {
    gc_collect_start();
    collect_events();
    emscripten_scan_stack(scan);
    emscripten_scan_registers(scan);
    gc_collect_end();
}
void nlr_jump_fail(void *error) { __builtin_trap(); }
void __fatal_error(const char *error) { __builtin_trap(); }

EMSCRIPTEN_KEEPALIVE void init_python(int trace) {
    tracing = trace;
    static mp_obj_t stack[32768];
    static uint8_t heap[2 * 1024 * 1024];
    mp_pystack_init(stack, stack + MP_ARRAY_SIZE(stack));
    gc_init(heap, heap + sizeof(heap));
    mp_init();
}

void report_exception(void *exception, int handler) {
    channel = 1;
    if (handler) {
        mp_printf(&mp_plat_print, "Ereignis %d\n", handler);
    }
    mp_obj_print_exception(&mp_plat_print, MP_OBJ_FROM_PTR(exception));
}

EMSCRIPTEN_KEEPALIVE int execute(const char *name, const char *source) {
    mp_stack_ctrl_init();
    mp_stack_set_limit(160 * 1024);
    nlr_buf_t nlr;
    if (nlr_push(&nlr) == 0) {
        mp_obj_dict_t *globals = mp_obj_module_get_globals(mp_obj_new_module(qstr_from_str(name)));
        mp_globals_set(globals);
        mp_locals_set(globals);
        bool is_main = strcmp(name, "__main__") == 0;
        qstr file = qstr_from_str(is_main ? "main.py" : name);
        if (is_main && tracing) {
            user_file = file;
        }
        mp_lexer_t *lex = mp_lexer_new_from_str_len(file, source, strlen(source), 0);
        mp_parse_tree_t tree = mp_parse(lex, MP_PARSE_FILE_INPUT);
        mp_call_function_0(mp_compile(&tree, file, false));
        nlr_pop();
        if (is_main) {
            run_events();
        }
        return 0;
    }
    report_exception(nlr.ret_val, 0);
    return 1;
}
