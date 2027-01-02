import cyberpi, time
b = cyberpi.barchart
for i in range(26):
    cyberpi.display.set_brush(255, 10 * i, 0)
    b.add(4 * i)
    time.sleep(0.1)
print("26 Werte")
time.sleep(2)
b.set_range(0, 200)
b.set_data([50, 100, 150])
b.update()
print("3 Balken")
time.sleep(2)
b.clear_data()
