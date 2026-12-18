let listener = () => {};

export function bindToast(fn) {
  listener = fn;
}

export function toast(type, message) {
  listener({ id: crypto.randomUUID(), type, message });
}
