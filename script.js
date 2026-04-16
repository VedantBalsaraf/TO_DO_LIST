document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const tiltContainer = document.getElementById('tilt-container');
    const taskInput = document.getElementById('task-input');
    const addBtn = document.getElementById('add-btn');
    const taskList = document.getElementById('task-list');
    const undoBtn = document.getElementById('undo-btn');
    const clearBtn = document.getElementById('clear-btn');
    const taskStats = document.getElementById('task-stats');
    const themeToggle = document.getElementById('theme-toggle');
    const filterBtns = document.querySelectorAll('.filter-btn');

    // State
    let tasks = JSON.parse(localStorage.getItem('taskmaster_tasks')) || [];
    let undoStack = []; // Elements can be a single task object or an array of task objects
    let currentId = tasks.length > 0 ? Math.max(...tasks.map(t => t.id)) + 1 : 0;
    let currentFilter = 'all'; // all, active, completed

    // --- Theme Management ---
    let isLightMode = localStorage.getItem('taskmaster_theme') === 'light';
    if (isLightMode) {
        document.documentElement.setAttribute('data-theme', 'light');
        themeToggle.innerHTML = '<i class="fa-solid fa-sun"></i>';
    }

    themeToggle.addEventListener('click', () => {
        isLightMode = !isLightMode;
        if (isLightMode) {
            document.documentElement.setAttribute('data-theme', 'light');
            themeToggle.innerHTML = '<i class="fa-solid fa-sun"></i>';
            localStorage.setItem('taskmaster_theme', 'light');
        } else {
            document.documentElement.removeAttribute('data-theme');
            themeToggle.innerHTML = '<i class="fa-solid fa-moon"></i>';
            localStorage.setItem('taskmaster_theme', 'dark');
        }
    });

    // --- 3D Tilt Effect ---
    document.addEventListener('mousemove', (e) => {
        if (window.innerWidth <= 600) return; // Disable tilt on mobile
        const xAxis = (window.innerWidth / 2 - e.pageX) / 50;
        const yAxis = (window.innerHeight / 2 - e.pageY) / 50;
        tiltContainer.style.transform = `rotateY(${xAxis}deg) rotateX(${yAxis}deg)`;
    });

    document.addEventListener('mouseleave', () => {
        tiltContainer.style.transform = `rotateY(0deg) rotateX(0deg)`;
    });

    // --- Filter Logic ---
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.getAttribute('data-filter');
            renderTasks();
        });
    });

    // --- Core Logic ---
    if (tasks.length === 0) {
        addTaskFromText("Defeat the time anomaly");
        addTaskFromText("Deploy 3D interface");
    } else {
        renderTasks();
        updateUI();
    }

    function saveTasks() {
        localStorage.setItem('taskmaster_tasks', JSON.stringify(tasks));
        updateUI();
    }

    // Add Task Event
    addBtn.addEventListener('click', () => {
        const text = taskInput.value.trim();
        if (text) {
            addTaskFromText(text);
            taskInput.value = '';
            taskInput.focus();
        }
    });

    taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const text = taskInput.value.trim();
            if (text) {
                addTaskFromText(text);
                taskInput.value = '';
            }
        }
    });

    // Undo Event
    undoBtn.addEventListener('click', () => {
        if (undoStack.length > 0) {
            const restoredState = undoStack.pop();
            if (Array.isArray(restoredState)) {
                // It was a batch clear
                tasks = [...restoredState, ...tasks];
            } else {
                // It was a single delete
                tasks.unshift(restoredState);
            }
            saveTasks();
            renderTasks();
        }
    });

    // Clear Completed Event
    clearBtn.addEventListener('click', () => {
        const completedTasks = tasks.filter(t => t.completed);
        if (completedTasks.length > 0) {
            undoStack.push(completedTasks); // Push the array of completed tasks
            tasks = tasks.filter(t => !t.completed);
            
            // Add removing animation to all completed elements
            document.querySelectorAll('.task-item.completed').forEach(el => el.classList.add('removing'));
            
            setTimeout(() => {
                saveTasks();
                renderTasks();
            }, 400);
        }
    });

    function addTaskFromText(text) {
        const newTask = {
            id: currentId++,
            text: text,
            completed: false,
            timestamp: Date.now()
        };
        tasks.push(newTask);
        saveTasks();
        renderTasks();
    }

    function removeTask(id) {
        const taskIndex = tasks.findIndex(t => t.id === id);
        if (taskIndex > -1) {
            const taskElement = document.querySelector(`.task-item[data-id="${id}"]`);
            if(taskElement) {
                taskElement.classList.add('removing');
                setTimeout(() => {
                    const deletedTask = tasks.splice(taskIndex, 1)[0];
                    undoStack.push(deletedTask);
                    saveTasks();
                    renderTasks();
                }, 400);
            } else {
                const deletedTask = tasks.splice(taskIndex, 1)[0];
                undoStack.push(deletedTask);
                saveTasks();
                renderTasks();
            }
        }
    }

    function toggleTask(id) {
        const taskIndex = tasks.findIndex(t => t.id === id);
        if (taskIndex > -1) {
            tasks[taskIndex].completed = !tasks[taskIndex].completed;
            saveTasks();
            renderTasks(); // Keep things simple, re-render
        }
    }
    
    function editTask(id) {
        const taskIndex = tasks.findIndex(t => t.id === id);
        if (taskIndex > -1) {
            const taskElement = document.querySelector(`.task-item[data-id="${id}"]`);
            const textContainer = taskElement.querySelector('.task-text-container');
            const originalText = tasks[taskIndex].text;
            
            textContainer.innerHTML = `<input type="text" class="edit-input" id="edit-input-${id}" value="${escapeHTML(originalText)}" />`;
            const inputField = document.getElementById(`edit-input-${id}`);
            inputField.focus();
            
            // Save on blur or enter
            const saveEdit = () => {
                const newText = inputField.value.trim();
                if (newText && newText !== originalText) {
                    tasks[taskIndex].text = newText;
                    saveTasks();
                }
                renderTasks();
            };
            
            inputField.addEventListener('blur', saveEdit);
            inputField.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    inputField.removeEventListener('blur', saveEdit); // prevent running twice
                    saveEdit();
                }
            });
        }
    }

    // --- Rendering ---
    function renderTasks() {
        taskList.innerHTML = '';
        
        let filteredTasks = tasks;
        if (currentFilter === 'active') {
            filteredTasks = tasks.filter(t => !t.completed);
        } else if (currentFilter === 'completed') {
            filteredTasks = tasks.filter(t => t.completed);
        }

        // Sort: incomplete first, then completed (unless filtering completed)
        const sortedTasks = [...filteredTasks].sort((a, b) => {
            if (a.completed === b.completed) {
                return b.timestamp - a.timestamp; // newest first
            }
            return a.completed ? 1 : -1;
        });

        sortedTasks.forEach(task => {
            const li = document.createElement('li');
            li.className = `task-item ${task.completed ? 'completed' : ''}`;
            li.setAttribute('data-id', task.id);

            li.innerHTML = `
                <div class="task-content">
                    <div class="custom-checkbox" onclick="toggleTask(${task.id})">
                        <i class="fa-solid fa-check"></i>
                    </div>
                    <div class="task-text-container" ondblclick="editTask(${task.id})">
                        <span class="task-text">${escapeHTML(task.text)}</span>
                    </div>
                </div>
                <div class="task-actions">
                    <button class="edit-btn" onclick="editTask(${task.id})" title="Edit Task">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                    <button class="delete-btn" onclick="removeTask(${task.id})" title="Send to the void">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            `;
            
            taskList.appendChild(li);
        });
        
        updateUI();
    }

    function updateUI() {
        const activeTasks = tasks.filter(t => !t.completed).length;
        const completedTasks = tasks.filter(t => t.completed).length;
        taskStats.textContent = `${activeTasks} remaining anomalies`;

        if (undoStack.length > 0) {
            undoBtn.classList.remove('hidden');
        } else {
            undoBtn.classList.add('hidden');
        }
        
        if (completedTasks > 0) {
            clearBtn.classList.remove('hidden');
        } else {
            clearBtn.classList.add('hidden');
        }
    }

    // Export globally for inline JS calls
    window.toggleTask = toggleTask;
    window.removeTask = removeTask;
    window.editTask = editTask;

    function escapeHTML(str) {
        return str.replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag] || tag)
        );
    }
});
