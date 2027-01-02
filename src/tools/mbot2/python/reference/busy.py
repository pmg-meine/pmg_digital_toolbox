import event
import time

counter = 0


@event.start
def busy_task():
    global counter

    time.sleep(2)

    print("Busy task started")

    while counter < 2000000:
        counter += 1

    print("Busy task finished")


@event.start
def monitoring_task():
    while True:
        print("Monitor:", counter)
        time.sleep(0.5)


@event.is_press("a")
def button_a():
    print("Button A:", counter)
