import { expect, it } from 'vitest';
import { run } from './runTestProgram';
import busy from './reference/busy.py?raw';
import shared from './reference/shared.py?raw';

it('schedules independent CPU loops and a sleeping observer', async () => {
  const result = await run(`
import event, time
counts = [0, 0]
@event.start
def first():
    while True:
        counts[0] += 1
@event.start
def second():
    while True:
        counts[1] += 2
@event.start
def observer():
    time.sleep_ms(100)
    print(counts)
`, 'empty', 10);
  expect(result.output, result.message).toHaveLength(1);
  expect(JSON.parse(result.output[0])).toEqual([expect.any(Number), expect.any(Number)]);
  for (const n of JSON.parse(result.output[0])) expect(n).toBeGreaterThan(1000);
});

it('matches hardware A with overlapping presses and two independent sleep periods', async () => {
  let tick = 0;
  const result = await run(shared, 'empty', 240, () => ({ 3: 1, 4: 1, 8: 1, 30: 2, 200: 1 })[++tick] ?? 0);
  expect(result.status, result.message).toBe('running');
  expect(result.output.filter(s => s.startsWith('Task 1'))).toEqual([1, 2, 3, 4].map(n => 'Task 1: ' + n));
  expect(result.output.filter(s => s.startsWith('Task 2'))).toEqual([1, 1, 2, 2, 3, 3, 4, 4].map(n => 'Task 2: ' + n));
  expect(result.output.filter(s => s.startsWith('Button'))).toEqual([
    'Button A pressed', 'Button B pressed', 'Button A finished', 'Button A pressed',
  ]);
  expect(result.output.indexOf('Task 1: 4')).toBeLessThan(result.output.indexOf('Button A finished'));
});

it('matches hardware B including a button interrupting a computation with no firmware calls', async () => {
  let tick = 0;
  const result = await run(busy.replace('2000000', '60000'), 'empty', 320, () => ++tick === 130 ? 1 : 0);
  expect(result.output, result.message).toContain('Busy task finished');
  const during = result.output.slice(result.output.indexOf('Busy task started') + 1, result.output.indexOf('Busy task finished'));
  for (const prefix of ['Monitor:', 'Button A:']) {
    const n = Number(during.find(line => line.startsWith(prefix))?.split(': ')[1]);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(60000);
  }
  expect(result.output.at(-1)).toBe('Monitor: 60000');
});

it('rotates a bounded tick budget fairly across 16 runnable registrations', async () => {
  const source = `
import event
def count(n):
    @event.start
    def task():
        while True:
            print(n)
            for i in range(1800):
                pass
for n in range(16):
    count(n)
`;
  const turns: string[][] = [];
  const result = await run(source, 'empty', 10, undefined, frame => turns.push(frame.output));
  expect(turns[0], result.message).toHaveLength(8);
  expect(new Set(turns.flat())).toHaveLength(16);
  for (let i = 0; i < 16; ++i) expect(result.output.filter(n => n === String(i))).toHaveLength(3);
  expect((await run(source, 'empty', 10)).output).toEqual(result.output);
});

it('keeps suspended Python and native stacks, locals and exception handlers alive through garbage collection', async () => {
  const result = await run(`
import event, time
shared = []
def nested(n):
    local = [str(n) * 500]
    try:
        try:
            raise ValueError(n)
        except ValueError as ex:
            time.sleep_ms(500)
            shared.append([str(ex), len(local[0])])
            raise
    except ValueError:
        print(shared)
@event.start
def first():
    nested(1)
@event.start
def second():
    nested(2)
@event.start
def churn():
    for i in range(2000):
        tmp = [i] * 1000
`);
  expect(result.status, result.message).toBe('finished');
  expect(result.output).toEqual(["[['1', 500]]", "[['1', 500], ['2', 500]]"]);
  expect(result.snapshot.time).toBeCloseTo(0.5);
});

it('suspends nested motor operations independently and clears completed locations', async () => {
  const locations: number[][] = [];
  const result = await run(`import mbot2, event, time
@event.start
def move():
    mbot2.straight(10)
@event.start
def watch():
    time.sleep(0.2)
    print(mbot2.EM_get_angle(1))
@event.start
def wait():
    time.sleep(1)
`, 'empty', 90, undefined, frame => locations.push(frame.executionLocations.map(location => location.line)));
  expect(result.output, result.message).toEqual(['60']);
  expect(result.status).toBe('finished');
  expect(locations[0]).toEqual([4, 7, 11]);
  expect(locations[12]).toEqual([4, 11]);
  expect(locations.at(-1)).toEqual([11]);
  expect(locations).toHaveLength(60);
  expect(result.executionLocations).toEqual([]);
  expect(result.snapshot.x).toBeCloseTo(40);
});

it('dispatches only rising edges to independent listeners, even while one is busy', async () => {
  const input = [1, 1, 0, 1, 0, 1, 1, 0, 1];
  const result = await run(`
import event, time
@event.is_press("a")
def slow():
    print("slow")
    time.sleep(0.1)
@event.is_press("a")
def fast():
    print("fast")
`, 'empty', 17, () => input.shift() ?? 0);
  expect(result.output).toEqual(['slow', 'fast', 'fast', 'fast', 'slow', 'fast']);
  expect(result.message).toBe('Warte auf Ereignis …');
});

it('routes each joystick direction and click and stays ready for repeated activations', async () => {
  let tick = 0;
  const result = await run(`
import event
def listen(key):
    @event.is_press(key)
    def action():
        print(key)
for key in ["up", "down", "left", "right", "middle"]:
    listen(key)
`, 'empty', 501, () => 4 << (tick++ % 5));
  expect(result.status, result.message).toBe('running');
  expect(result.output).toEqual(Array(100).fill(['up', 'down', 'left', 'right', 'middle']).flat());
});

it('stops every task on a listener error and attributes it to the correct handler', async () => {
  const result = await run(`import mbot2, event
@event.start
def drive():
    mbot2.forward()
    while True: pass
@event.is_press("b")
def broken():
    print(1 / 0)
`, 'empty', 4, () => 2);
  expect(result.status).toBe('error');
  expect(result.message).toMatch(/Ereignis 2.*Zeile 8.*ZeroDivisionError/);
  expect(result.executionLocations).toEqual([{ filename: 'main.py', line: 8 }]);
  expect(result.snapshot.left).toBe(0);
});

it('reports resource limits and starts the next program with no listeners or tasks', async () => {
  expect((await run('import event\nfor i in range(17): event.start(print)')).message).toContain('Maximal 16 Ereignisse');
  expect((await run('import event\n@event.start\ndef bad():\n    a = [0]*2000000')).message).toContain('Speicher');
  expect((await run('print("neu")')).status).toBe('finished');
});

it('starts once after module initialization and preserves competing immediate commands in registration order', async () => {
  const commands: number[][] = [];
  const result = await run(`
import event, mbot2, time
@event.start
def first():
    print("first")
    mbot2.forward(40, 0.1)
    print("done")
@event.start
def second():
    mbot2.backward(10)
    time.sleep(0.2)
    print(mbot2.EM_get_speed(1))
time.sleep(0.05)
print("ready")
`, 'empty', 30, undefined, frame => commands.push(frame.motors));
  expect(result.output, result.message).toEqual(['ready', 'first', 'done', '0']);
  expect(commands).toHaveLength(15);
  expect(commands[3]).toEqual([-10, 10]);
  expect(commands[9]).toEqual([0, 0]);
  expect(result.status).toBe('finished');
});

it('bounds recursive event stacks and still reports the user location', async () => {
  const result = await run('import event\n@event.start\ndef recurse():\n    recurse()');
  expect(result.status).toBe('error');
  expect(result.message).toContain('Zeile 4');
});
