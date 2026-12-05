import { commandReferenceGroups, SHORTCUT_NAMES } from './shared/command-reference-data.js';

const add = (parent, tag, text = '') => {
    const node = parent.ownerDocument.createElement(tag);
    if (text) node.textContent = text;
    parent.append(node);
    return node;
};

export function renderCommandReference(document) {
    const list = document.getElementById('command-reference-list');
    list.replaceChildren();
    for (const [index, group] of commandReferenceGroups().entries()) {
        const section = add(list, 'section');
        section.className = 'card';
        const title = add(section, 'h2', group.heading);
        title.id = 'reference-group-' + index;
        section.setAttribute('aria-labelledby', title.id);
        const caveat = add(section, 'p', group.caveat); caveat.className = 'hint';
        const rows = add(section, 'dl');
        for (const item of group.commands) {
            add(add(rows, 'dt'), 'code', item.query);
            const details = add(rows, 'dd');
            add(details, 'strong', item.title);
            add(details, 'p', item.note);
        }
    }
}

export async function renderAssignedShortcuts(document, api) {
    const list = document.getElementById('assigned-shortcuts');
    list.replaceChildren();
    const values = new Map(Object.entries(SHORTCUT_NAMES).map(([name, title]) => {
        add(list, 'dt', title); return [name, add(list, 'dd', 'Checking…')];
    }));
    try {
        const commands = await api.commands.getAll();
        if (!Array.isArray(commands)) throw new Error('No shortcut assignments returned.');
        for (const [name, value] of values) {
            const matching = commands.filter(command => command.name === name);
            const shortcut = matching.length === 1 ? matching[0].shortcut : undefined;
            value.textContent = shortcut === '' ? 'Not assigned'
                : typeof shortcut === 'string' && shortcut.trim() ? shortcut : 'Unavailable';
        }
    } catch {
        for (const value of values.values()) value.textContent = 'Unavailable';
    }
}

if (typeof document !== 'undefined' && document.getElementById('command-reference-list')) {
    renderCommandReference(document);
    void renderAssignedShortcuts(document, typeof chrome === 'undefined' ? {} : chrome);
}
