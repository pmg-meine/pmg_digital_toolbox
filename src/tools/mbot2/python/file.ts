export function exportPython(source: string) {
  const url = URL.createObjectURL(new Blob([source], { type: 'text/x-python;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'main.py';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
