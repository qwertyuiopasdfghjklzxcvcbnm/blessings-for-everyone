const section = document.querySelector('.walkthrough');
const steps = [...section.querySelectorAll('details')];
const prev = document.querySelector('#prev');
const next = document.querySelector('#next');
const progress = document.querySelector('#progress');
let active = 0;
function select(index, scroll = true) {
    if (!steps[index]) return;
    active = index;
    steps.forEach((step, i) => { step.open = i === active; });
    prev.disabled = active === 0;
    next.disabled = active === steps.length - 1;
    progress.textContent = '第 ' + (active + 1) + ' / ' + steps.length + ' 步';
    if (scroll && matchMedia('(max-width:760px)').matches) {
        steps[index].scrollIntoView({block:'start'});
    }
}
steps.forEach((step, index) => step.querySelector('summary').addEventListener('click', event => {
    event.preventDefault();
    select(index);
}));
prev.onclick = () => select(active - 1);
next.onclick = () => select(active + 1);
section.classList.add('enhanced');
section.querySelector('nav').hidden = false;
select(0, false);