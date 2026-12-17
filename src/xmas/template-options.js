// Capabilities live alongside the catalog entry, not in separate filter lists.
const filters = {
    maxPhotos: '上传照片', background: '更换背景图', camera: '可用手势',
    themes: '可换配色', shapes: '可切换形态'
};
export function featureTags(entry) {
    return Object.keys(filters).filter(key => entry.features?.[key]).map(key => filters[key]);
}
export function featureFilters(entries) {
    const tags = new Set(entries.flatMap(featureTags));
    return ['全部', ...Object.values(filters).filter(name => tags.has(name))];
}

// Dedicated editors use typed values instead of searching the rendered page for text.
const editors = {
    shiguang: {
        fields: [
            ['headline','主标题','把回忆，\n藏进一树星光。','multiline'],
            ['subtitle','副标题','张开手，让星光散落。\n轻轻一捏，把珍藏的瞬间带到眼前。','multiline'],
            ['theme','主题配色','classic',{classic:'松绿暖金',ice:'冰雪星蓝',rose:'樱花粉金',champagne:'鎏金星夜'}],
            ['shape','初始形态','tree',{tree:'圣诞树',cloud:'星光云',ring:'圣诞花环',heart:'爱心'}]
        ],
        advanced: [
            ['greenery','树身绿意','balanced',{accent:'少量点缀',balanced:'自然绿',lush:'浓绿'}],
            ['treeBrightness','树身亮度',100,[50,150]],
            ['cloudBrightness','星云亮度',100,[50,170]],
            ['glow','柔光光晕',100,[0,150]],
            ['twinkle','星芒闪烁',100,[0,130]],
            ['bellSound','开启轻铃音',false],
            ['brandTitle','左上角标题','拾光圣诞'],
            ['brandSubtitle','左上角副标题','A LITTLE CHRISTMAS MAGIC'],
            ['edition','标题上方小字','CHRISTMAS, IN YOUR HANDS'],
            ['footerTagline','底部寄语','MADE OF LIGHT & LITTLE MEMORIES']
        ]
    }
};

export function mountOptions(container, name) {
    container.replaceChildren();
    const schema = editors[name];
    container.hidden = !schema;
    if (!schema) return null;

    const values = new Map();
    function add(parent, [key, title, initial, type]) {
        const label = document.createElement('label');
        label.textContent = title;
        const range = Array.isArray(type);
        const select = !range && typeof type === 'object';
        const input = document.createElement(select ? 'select' : type === 'multiline' ? 'textarea' : 'input');
        input.id = name + '-' + key;
        if (select) {
            for (const [value, text] of Object.entries(type)) input.add(new Option(text, value));
        } else if (range) {
            input.type = 'range';
            [input.min, input.max] = type;
            const amount = document.createElement('span');
            label.append(amount);
            input.oninput = () => { amount.textContent = input.value + '%'; };
        } else if (typeof initial === 'boolean') {
            input.type = 'checkbox';
        } else {
            input.maxLength = type === 'multiline' ? 160 : 80;
        }
        if (input.type === 'checkbox') input.checked = initial;
        else input.value = initial;
        if (range) input.oninput();
        values.set(key, () => input.type === 'checkbox' ? input.checked : range ? input.valueAsNumber : input.value);
        label.append(input);
        parent.append(label);
    }
    for (const field of schema.fields) add(container, field);
    if (schema.advanced?.length) {
        const more = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = '高级设置 · 光效、声音与文案';
        more.append(summary);
        for (const field of schema.advanced) add(more, field);
        container.append(more);
    }
    return () => Object.fromEntries(Array.from(values, ([key, get]) => [key, get()]));
}
