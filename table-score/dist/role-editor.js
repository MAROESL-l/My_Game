import {validateRoles} from './identity-rules.js?v=1.13.0';

const example = {
  capacity:6,
  roles:[{name:'侦探', count:1}, {name:'卧底', count:1}, {name:'平民', count:4}]
};

function stepper(label, value, min) {
  return `<div class="role-stepper">
    <button type="button" data-step="-1" aria-label="减少${label}">−</button>
    <input type="number" inputmode="numeric" aria-label="${label}" min="${min}" max="32" value="${value}" required>
    <button type="button" data-step="1" aria-label="增加${label}">＋</button>
  </div>`;
}

// Shared by the creation form and the host's lobby dialog. Only the host edits a draft.
export function roleEditor(field, initial = example) {
  field.innerHTML = `
    <div class="role-capacity"><b>游玩人数 <small>含房主</small></b>${stepper('游玩人数',initial.capacity,2)}</div>
    <div class="role-deck">
      <header><b>身份牌</b><span data-total></span></header>
      <div class="role-rows"></div>
      <button class="role-add" type="button">＋ 添加身份</button>
      <p role="status"></p>
    </div>`;
  const capacity = field.querySelector('.role-capacity input');
  capacity.name = 'capacity';
  const rows = field.querySelector('.role-rows');
  const add = field.querySelector('.role-add');
  const total = field.querySelector('[data-total]');
  const hint = field.querySelector('[role=status]');
  const submit = field.form.querySelector('button[type=submit]');

  function append(name, count) {
    const row = document.createElement('div');
    row.className = 'role-line';
    row.innerHTML = `<input type="text" autocomplete="off" maxlength="16" placeholder="身份名称" required>
      ${stepper('张数',count,1)}
      <button type="button" class="role-remove" aria-label="删除身份">
        <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>
        </svg>
      </button>`;
    const input = row.querySelector('input');
    input.value = name;
    rows.append(row);
    return input;
  }
  for (const {name,count} of initial.roles) append(name,count);

  function read() {
    const roles = Array.from(rows.children, row => ({
      name:row.querySelector('[type=text]').value,
      count:row.querySelector('[type=number]').valueAsNumber
    }));
    return {capacity:capacity.valueAsNumber, roles};
  }
  function check() {
    if (field.disabled) {
      submit.disabled = false;
      return;
    }
    const draft = read();
    const sum = draft.roles.reduce((n, role) => n + (role.count || 0), 0);
    total.textContent = sum + ' 张 / ' + (draft.capacity || 0) + ' 人';
    add.disabled = draft.roles.length >= 32;
    for (const [index, row] of Array.from(rows.children).entries()) {
      const id = '第 ' + (index + 1) + ' 种身份';
      row.querySelector('[type=text]').setAttribute('aria-label', id + '名称');
      row.querySelector('[type=number]').setAttribute('aria-label', id + '张数');
      const remove = row.querySelector('.role-remove');
      remove.setAttribute('aria-label','删除' + id);
      remove.disabled = draft.roles.length === 1;
    }
    for (const input of field.querySelectorAll('input[type=number]')) {
      input.previousElementSibling.disabled = input.valueAsNumber <= Number(input.min);
      input.nextElementSibling.disabled = input.valueAsNumber >= Number(input.max);
    }
    try {
      validateRoles(draft.capacity, draft.roles);
      hint.textContent = '张数与人数一致，每人随机抽取一张。';
      submit.disabled = false;
    } catch (error) {
      hint.textContent = error.message;
      submit.disabled = true;
    }
    hint.classList.toggle('invalid',submit.disabled);
  }

  field.oninput = check;
  field.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button === add) {
      append('',1).focus();
    } else if (button.dataset.step) {
      const input = button.parentElement.querySelector('input');
      input.stepUp(Number(button.dataset.step));
    } else if (button.classList.contains('role-remove')) {
      button.closest('.role-line').remove();
    }
    check();
  };
  check();
  return {check, read};
}
