import cyberpi, time
l = cyberpi.linechart
l.set_step(24)
for wert in (0, 25, 100, 50, 125, -10):
    l.add(wert)
    time.sleep(0.25)
time.sleep(1)
l.hide()
time.sleep(1)
l.show()
l.set_range(-100, 100)
l.update()
print("Bereich -100 bis 100")
time.sleep(2)
l.clear_data()
