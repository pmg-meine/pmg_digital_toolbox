#include <stdint.h>
#include <alloca.h>

// Start from the core language. No filesystem, native code, JS proxies or FFI.
#define MICROPY_CONFIG_ROM_LEVEL MICROPY_CONFIG_ROM_LEVEL_CORE_FEATURES
#define MICROPY_ENABLE_EXTERNAL_IMPORT (0)
#define MICROPY_ENABLE_GC (1)
#define MICROPY_ENABLE_SOURCE_LINE (1)
#define MICROPY_ERROR_REPORTING MICROPY_ERROR_REPORTING_DETAILED
#define MICROPY_PY_MATH_CONSTANTS (1)
#define MICROPY_PY_MATH_FACTORIAL (1)
#define MICROPY_ENABLE_PYSTACK (1)
#define MICROPY_STACK_CHECK (1)
#define MICROPY_PY_IO (0)
#define MICROPY_PY_SYS_STDFILES (0)
#define MICROPY_PY_BUILTINS_STR_UNICODE (1)
#define MICROPY_PY_BUILTINS_STR_SPLITLINES (1)
#define MICROPY_PY_BUILTINS_ENUMERATE (1)
#define MICROPY_PY_MATH_SPECIAL_FUNCTIONS (1)
#define MICROPY_FLOAT_IMPL MICROPY_FLOAT_IMPL_DOUBLE
#define MICROPY_LONGINT_IMPL MICROPY_LONGINT_IMPL_MPZ
#define MICROPY_USE_INTERNAL_PRINTF (0)
#define MICROPY_HW_BOARD_NAME "mBot2 Simulator"
#define MICROPY_HW_MCU_NAME "WebAssembly"
#define MICROPY_PY_SYS_PLATFORM "webassembly"
#define MICROPY_MPHALPORT_H "ports/webassembly/mphalport.h"
#define MP_SSIZE_MAX (0x7fffffff)
typedef int mp_int_t;
typedef unsigned mp_uint_t;
typedef long mp_off_t;

void poll_vm(void);
#define MICROPY_VM_HOOK_LOOP poll_vm();
#define MICROPY_VM_HOOK_RETURN poll_vm();

// Keep the calling user frame accessible while firmware code yields.
#define MICROPY_WRAP_MP_EXECUTE_BYTECODE(f) inner_execute_bytecode
