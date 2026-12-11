const STORAGE_KEY = 'remote-lab-demo-todos';

const form = document.querySelector('#new-form');
const input = document.querySelector('#new-input');
const list = document.querySelector('#list');
const summary = document.querySelector('#summary');
const clearButton = document.querySelector('#clear');

let todos = load();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

function render() {
  list.replaceChildren(
    ...todos.map((todo, index) => {
      const item = document.createElement('li');
      if (todo.done) {
        item.classList.add('done');
      }

      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = todo.done;
      checkbox.addEventListener('change', () => {
        todos[index].done = checkbox.checked;
        save();
        render();
      });
      label.append(checkbox, document.createTextNode(todo.text));

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove';
      remove.textContent = '删除';
      remove.addEventListener('click', () => {
        todos.splice(index, 1);
        save();
        render();
      });

      item.append(label, remove);
      return item;
    }),
  );

  const left = todos.filter((todo) => !todo.done).length;
  summary.textContent =
    todos.length === 0
      ? '还没有条目'
      : `共 ${todos.length} 条，未完成 ${left} 条`;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) {
    return;
  }
  todos.push({ text: text, done: false });
  input.value = '';
  save();
  render();
});

clearButton.addEventListener('click', () => {
  if (todos.length === 0) {
    return;
  }
  todos = [];
  save();
  render();
});

render();
