import cyberpi, time
k = cyberpi.console
k.set_font(16)
k.print("Hallo ")
k.println("Welt")
time.sleep(1)
for n in range(10):
    k.println(str(n) + " abcdefghijklmnop")
    time.sleep(0.25)
k.hide()
time.sleep(1)
k.show()
time.sleep(1)
k.clear()
print("Ende")
