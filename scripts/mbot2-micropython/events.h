#pragma once
#include "py/bc.h"

extern mp_code_state_t *user_frame;
int current_line(void);
double read_input(int key);
void next_tick(const int *lines, int count, int waiting);
void report_exception(void *exception, int handler);

mp_obj_t register_event(mp_obj_t function, mp_obj_t mask);
void collect_events(void);
void suspend_task(double deadline);
void run_events(void);
