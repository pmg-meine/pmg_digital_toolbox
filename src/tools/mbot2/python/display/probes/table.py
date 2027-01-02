import cyberpi, time
t = cyberpi.table
print("Grenzen", t.MAX_ROW, t.MAX_COLUMN)
for r, s in ((1, 1), (4, 3), (0, 0), (5, 4)):
    try:
        t.add(r, s, str(r) + "/" + str(s))
        print(r, s, "ok")
    except Exception as e:
        print(r, s, e)
time.sleep(1)
t.add(1, 1, 42)
time.sleep(1)
t.hide()
time.sleep(1)
t.show()
