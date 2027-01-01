# Build only when updating the bundled interpreter, not during npm builds.
# Pin the archive metadata so the VM reports its own version, independent of the enclosing checkout.
export MICROPY_GIT_TAG = v1.26.1
export MICROPY_GIT_HASH = 647c8b96
export SOURCE_DATE_EPOCH = 1757564472

include $(TOP)/py/mkenv.mk
include $(TOP)/py/py.mk

CC = emcc
CFLAGS += -I. -I$(TOP) -I$(BUILD) -std=c99 -Os -DNDEBUG
SRC_QSTR += main.c events.c
OBJ = $(PY_CORE_O) $(BUILD)/main.o $(BUILD)/events.o $(BUILD)/shared/runtime/stdout_helpers.o

all: $(BUILD)/micropython.mjs

$(BUILD)/micropython.mjs: $(OBJ)
	$(CC) $^ -Os --no-entry -sENVIRONMENT=worker -sMODULARIZE -sEXPORT_ES6 \
	  -sFILESYSTEM=0 -sDYNAMIC_EXECUTION=0 -sSTACK_SIZE=524288 -sINITIAL_MEMORY=16777216 \
	  -sASYNCIFY -sASYNCIFY_STACK_SIZE=524288 -sEXPORTED_RUNTIME_METHODS=ccall \
	  -o $@
	sed -i 's/[[:blank:]]*$$//' $@

include $(TOP)/py/mkrules.mk
