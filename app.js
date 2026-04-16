/* ===========================
   NOSSAS NOTAS — App Logic
   Firebase Firestore realtime
   ========================= */

// Firebase config (uses ImaginaTech Firestore)
const firebaseConfig = {
    apiKey: 'AIzaSyDZxuazTrmimr0951TmTCKckI4Ede2hdn4',
    authDomain: 'imaginatech-servicos.firebaseapp.com',
    projectId: 'imaginatech-servicos',
    storageBucket: 'imaginatech-servicos.firebasestorage.app',
    messagingSenderId: '321455309872',
    appId: '1:321455309872:web:e7ba49a0f020bbae1159f5'
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// Collection reference
const COLLECTION = 'nossas-notas';

// Delay before removing checked item (ms)
const REMOVE_DELAY = 1200;

// ===========================
// DOM REFERENCES
// ===========================

const lists = {
    pando: document.querySelector('.notes-list[data-owner="pando"]'),
    pacotinha: document.querySelector('.notes-list[data-owner="pacotinha"]')
};

const emptyStates = {
    pando: document.querySelector('.empty-state[data-owner="pando"]'),
    pacotinha: document.querySelector('.empty-state[data-owner="pacotinha"]')
};

const forms = {
    pando: document.querySelector('.add-form[data-owner="pando"]'),
    pacotinha: document.querySelector('.add-form[data-owner="pacotinha"]')
};

// ===========================
// TOAST NOTIFICATION
// ===========================

let toastTimer = null;
function showToast(message) {
    let toast = document.querySelector('.toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'toast';
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    clearTimeout(toastTimer);
    // Force reflow for re-trigger
    toast.classList.remove('visible');
    void toast.offsetWidth;
    toast.classList.add('visible');
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 2500);
}

// ===========================
// RENDER A SINGLE NOTE
// ===========================

function createNoteElement(id, data, owner) {
    const li = document.createElement('li');
    li.className = 'note-item';
    li.dataset.id = id;
    if (data.done) li.classList.add('checked');

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'note-checkbox';
    checkbox.checked = data.done || false;
    checkbox.setAttribute('aria-label', data.done ? 'Desmarcar nota' : 'Marcar como feita');

    const text = document.createElement('span');
    text.className = 'note-text';
    text.textContent = data.text;

    const del = document.createElement('button');
    del.className = 'note-delete';
    del.innerHTML = '&times;';
    del.setAttribute('aria-label', 'Excluir nota');

    li.appendChild(checkbox);
    li.appendChild(text);
    li.appendChild(del);

    // Check/uncheck handler
    checkbox.addEventListener('change', () => {
        const checked = checkbox.checked;
        db.collection(COLLECTION).doc(id).update({ done: checked });
    });

    // Delete handler
    del.addEventListener('click', () => {
        db.collection(COLLECTION).doc(id).delete();
    });

    return li;
}

// ===========================
// ANIMATE REMOVAL OF CHECKED ITEMS
// ===========================

function scheduleRemoval(li, id) {
    // Already scheduled
    if (li.dataset.removing) return;
    li.dataset.removing = 'true';

    setTimeout(() => {
        li.classList.add('removing');
        // After CSS transition ends, delete from Firestore
        setTimeout(() => {
            db.collection(COLLECTION).doc(id).delete();
        }, 500);
    }, REMOVE_DELAY);
}

// ===========================
// UPDATE EMPTY STATE
// ===========================

function updateEmptyState(owner) {
    const list = lists[owner];
    const empty = emptyStates[owner];
    const hasItems = list.querySelectorAll('.note-item:not(.removing)').length > 0;
    empty.classList.toggle('visible', !hasItems);
}

// ===========================
// REALTIME LISTENER
// ===========================

function listenToNotes(owner) {
    const list = lists[owner];
    list.classList.add('loading');

    db.collection(COLLECTION)
        .where('owner', '==', owner)
        .orderBy('createdAt', 'asc')
        .onSnapshot(snapshot => {
            list.classList.remove('loading');

            snapshot.docChanges().forEach(change => {
                const id = change.doc.id;
                const data = change.doc.data();
                const existing = list.querySelector(`[data-id="${id}"]`);

                if (change.type === 'added') {
                    if (!existing) {
                        const li = createNoteElement(id, data, owner);
                        list.appendChild(li);

                        // If already done on load, schedule removal
                        if (data.done) {
                            scheduleRemoval(li, id);
                        }
                    }
                }

                if (change.type === 'modified') {
                    if (existing) {
                        const checkbox = existing.querySelector('.note-checkbox');
                        const text = existing.querySelector('.note-text');

                        text.textContent = data.text;

                        if (data.done && !existing.classList.contains('checked')) {
                            checkbox.checked = true;
                            existing.classList.add('checked');
                            scheduleRemoval(existing, id);
                        } else if (!data.done && existing.classList.contains('checked')) {
                            checkbox.checked = false;
                            existing.classList.remove('checked');
                            delete existing.dataset.removing;
                        }
                    }
                }

                if (change.type === 'removed') {
                    if (existing) {
                        if (!existing.classList.contains('removing')) {
                            existing.classList.add('removing');
                            setTimeout(() => existing.remove(), 500);
                        } else {
                            existing.remove();
                        }
                    }
                }
            });

            updateEmptyState(owner);
        }, err => {
            list.classList.remove('loading');
            showToast('Erro ao carregar notas');
        });
}

// ===========================
// ADD NOTE
// ===========================

function setupForm(owner) {
    const form = forms[owner];
    const input = form.querySelector('input');

    form.addEventListener('submit', e => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;

        db.collection(COLLECTION).add({
            text,
            owner,
            done: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        input.value = '';
        input.focus();
    });
}

// ===========================
// INIT
// ===========================

function init() {
    setupForm('pando');
    setupForm('pacotinha');
    listenToNotes('pando');
    listenToNotes('pacotinha');

    // Show empty states initially
    updateEmptyState('pando');
    updateEmptyState('pacotinha');
}

init();
