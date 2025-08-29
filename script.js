// Smart Task Manager JavaScript

class TaskManager {
    constructor() {
        this.tasks = JSON.parse(localStorage.getItem('tasks') || '[]');
        this.currentEditId = null;
        this.currentView = 'grid';
        this.filters = {
            search: '',
            category: 'all',
            priority: 'all',
            status: 'all',
            sort: 'deadline'
        };
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.renderTasks();
        this.updateStats();
        this.generateTaskIds();
    }

    generateTaskIds() {
        // Ensure all tasks have unique IDs
        this.tasks.forEach((task, index) => {
            if (!task.id) {
                task.id = 'task_' + Date.now() + '_' + index;
            }
        });
        this.saveTasks();
    }

    setupEventListeners() {
        // Search functionality
        document.getElementById('search-input').addEventListener('input', (e) => {
            this.filters.search = e.target.value.toLowerCase();
            this.renderTasks();
        });

        // Filter functionality
        document.getElementById('category-filter').addEventListener('change', (e) => {
            this.filters.category = e.target.value;
            this.renderTasks();
        });

        document.getElementById('priority-filter').addEventListener('change', (e) => {
            this.filters.priority = e.target.value;
            this.renderTasks();
        });

        document.getElementById('status-filter').addEventListener('change', (e) => {
            this.filters.status = e.target.value;
            this.renderTasks();
        });

        document.getElementById('sort-filter').addEventListener('change', (e) => {
            this.filters.sort = e.target.value;
            this.renderTasks();
        });

        // Form submission
        document.getElementById('task-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveTask();
        });

        // Character counters
        this.setupCharacterCounters();

        // Tag functionality
        this.setupTagsInput();

        // File import
        document.getElementById('import-file').addEventListener('change', (e) => {
            this.handleFileImport(e.target.files[0]);
        });

        // Modal click outside to close
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal-overlay')) {
                this.closeAllModals();
            }
        });

        // Escape key to close modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAllModals();
            }
        });
    }

    setupCharacterCounters() {
        const titleInput = document.getElementById('task-title');
        const descInput = document.getElementById('task-description');
        const tagsInput = document.getElementById('task-tags');

        titleInput.addEventListener('input', () => {
            this.updateCharCounter(titleInput, 100);
        });

        descInput.addEventListener('input', () => {
            this.updateCharCounter(descInput, 500);
        });
    }

    updateCharCounter(input, maxLength) {
        const counter = input.parentElement.querySelector('.char-counter');
        const currentLength = input.value.length;
        counter.textContent = `${currentLength}/${maxLength}`;
        
        if (currentLength > maxLength * 0.9) {
            counter.style.color = 'var(--danger-color)';
        } else if (currentLength > maxLength * 0.7) {
            counter.style.color = 'var(--warning-color)';
        } else {
            counter.style.color = 'var(--text-secondary)';
        }
    }

    setupTagsInput() {
        const tagsInput = document.getElementById('task-tags');
        const tagsPreview = document.getElementById('tags-preview');
        let tags = [];

        tagsInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                const tag = tagsInput.value.trim();
                if (tag && !tags.includes(tag)) {
                    tags.push(tag);
                    this.renderTagsPreview(tags, tagsPreview);
                    tagsInput.value = '';
                }
            }
        });

        tagsInput.addEventListener('blur', () => {
            const tag = tagsInput.value.trim();
            if (tag && !tags.includes(tag)) {
                tags.push(tag);
                this.renderTagsPreview(tags, tagsPreview);
                tagsInput.value = '';
            }
        });

        // Store tags reference for form submission
        this.currentTags = tags;
    }

    renderTagsPreview(tags, container) {
        container.innerHTML = tags.map(tag => `
            <div class="tag-preview">
                ${tag}
                <button type="button" class="tag-remove" onclick="taskManager.removeTag('${tag}')">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('');
    }

    removeTag(tagToRemove) {
        this.currentTags = this.currentTags.filter(tag => tag !== tagToRemove);
        const tagsPreview = document.getElementById('tags-preview');
        this.renderTagsPreview(this.currentTags, tagsPreview);
    }

    saveTask() {
        const formData = new FormData(document.getElementById('task-form'));
        const taskData = {
            id: this.currentEditId || 'task_' + Date.now(),
            title: formData.get('title').trim(),
            description: formData.get('description').trim(),
            category: formData.get('category'),
            priority: formData.get('priority'),
            deadline: formData.get('deadline'),
            duration: formData.get('duration'),
            tags: this.currentTags || [],
            status: 'pending',
            createdAt: this.currentEditId ? this.tasks.find(t => t.id === this.currentEditId)?.createdAt || new Date().toISOString() : new Date().toISOString(),
            completedAt: null
        };

        // Validation
        if (!taskData.title || !taskData.category || !taskData.priority) {
            this.showNotification('Please fill in all required fields', 'error');
            return;
        }

        if (this.currentEditId) {
            // Update existing task
            const taskIndex = this.tasks.findIndex(t => t.id === this.currentEditId);
            if (taskIndex !== -1) {
                // Preserve status and completion date if editing completed task
                const existingTask = this.tasks[taskIndex];
                taskData.status = existingTask.status;
                taskData.completedAt = existingTask.completedAt;
                this.tasks[taskIndex] = taskData;
                this.showNotification('Task updated successfully!', 'success');
            }
        } else {
            // Add new task
            this.tasks.push(taskData);
            this.showNotification('Task created successfully!', 'success');
        }

        this.saveTasks();
        this.renderTasks();
        this.updateStats();
        this.closeTaskModal();
    }

    editTask(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;

        this.currentEditId = taskId;
        this.currentTags = [...(task.tags || [])];

        // Populate form
        document.getElementById('task-title').value = task.title;
        document.getElementById('task-description').value = task.description || '';
        document.getElementById('task-category').value = task.category;
        document.getElementById('task-priority').value = task.priority;
        document.getElementById('task-deadline').value = task.deadline || '';
        document.getElementById('task-duration').value = task.duration || '';
        document.getElementById('task-tags').value = '';

        // Update character counters
        this.updateCharCounter(document.getElementById('task-title'), 100);
        this.updateCharCounter(document.getElementById('task-description'), 500);

        // Render tags preview
        const tagsPreview = document.getElementById('tags-preview');
        this.renderTagsPreview(this.currentTags, tagsPreview);

        // Update modal title
        document.getElementById('modal-title').innerHTML = '<i class="fas fa-edit"></i> Edit Task';

        this.openTaskModal();
    }

    deleteTask(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;

        this.showConfirmModal(
            'Delete Task',
            `Are you sure you want to delete "${task.title}"? This action cannot be undone.`,
            () => {
                this.tasks = this.tasks.filter(t => t.id !== taskId);
                this.saveTasks();
                this.renderTasks();
                this.updateStats();
                this.showNotification('Task deleted successfully!', 'success');
            }
        );
    }

    toggleTaskComplete(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;

        if (task.status === 'completed') {
            task.status = 'pending';
            task.completedAt = null;
        } else {
            task.status = 'completed';
            task.completedAt = new Date().toISOString();
        }

        this.saveTasks();
        this.renderTasks();
        this.updateStats();
        
        const action = task.status === 'completed' ? 'completed' : 'marked as pending';
        this.showNotification(`Task ${action}!`, 'success');
    }

    renderTasks() {
        const container = document.getElementById('tasks-container');
        const emptyState = document.getElementById('empty-state');
        
        // Apply filters
        let filteredTasks = this.getFilteredTasks();
        
        if (filteredTasks.length === 0) {
            container.style.display = 'none';
            emptyState.style.display = 'block';
            return;
        }
        
        container.style.display = this.currentView === 'grid' ? 'grid' : 'flex';
        container.className = this.currentView === 'grid' ? 'tasks-grid' : 'tasks-list';
        emptyState.style.display = 'none';

        container.innerHTML = filteredTasks.map(task => this.createTaskCard(task)).join('');
    }

    getFilteredTasks() {
        let filtered = [...this.tasks];

        // Search filter
        if (this.filters.search) {
            filtered = filtered.filter(task => 
                task.title.toLowerCase().includes(this.filters.search) ||
                (task.description && task.description.toLowerCase().includes(this.filters.search)) ||
                task.category.toLowerCase().includes(this.filters.search) ||
                (task.tags && task.tags.some(tag => tag.toLowerCase().includes(this.filters.search)))
            );
        }

        // Category filter
        if (this.filters.category !== 'all') {
            filtered = filtered.filter(task => task.category === this.filters.category);
        }

        // Priority filter
        if (this.filters.priority !== 'all') {
            filtered = filtered.filter(task => task.priority === this.filters.priority);
        }

        // Status filter
        if (this.filters.status !== 'all') {
            if (this.filters.status === 'overdue') {
                filtered = filtered.filter(task => this.isTaskOverdue(task));
            } else {
                filtered = filtered.filter(task => task.status === this.filters.status);
            }
        }

        // Sort
        filtered.sort((a, b) => {
            switch (this.filters.sort) {
                case 'deadline':
                    if (!a.deadline && !b.deadline) return 0;
                    if (!a.deadline) return 1;
                    if (!b.deadline) return -1;
                    return new Date(a.deadline) - new Date(b.deadline);
                case 'priority':
                    const priorityOrder = { high: 3, medium: 2, low: 1 };
                    return priorityOrder[b.priority] - priorityOrder[a.priority];
                case 'created':
                    return new Date(b.createdAt) - new Date(a.createdAt);
                case 'title':
                    return a.title.localeCompare(b.title);
                default:
                    return 0;
            }
        });

        return filtered;
    }

    createTaskCard(task) {
        const isOverdue = this.isTaskOverdue(task);
        const statusClass = task.status === 'completed' ? 'completed' : (isOverdue ? 'overdue' : '');
        const deadlineText = this.formatDeadline(task.deadline);
        const priorityEmoji = { high: '🔴', medium: '🟡', low: '🟢' }[task.priority];
        const categoryEmoji = {
            Work: '💼', Personal: '👤', Study: '📚', Health: '💪',
            Shopping: '🛒', Finance: '💰', Other: '📌'
        }[task.category];

        return `
            <div class="task-card ${statusClass} fade-in" data-task-id="${task.id}">
                <div class="task-header">
                    <div>
                        <h3 class="task-title">${this.escapeHtml(task.title)}</h3>
                        <div class="task-meta">
                            <span class="task-category">${categoryEmoji} ${task.category}</span>
                            <span class="task-priority ${task.priority}">${priorityEmoji} ${task.priority}</span>
                        </div>
                    </div>
                    <div class="task-actions">
                        <button class="task-action-btn complete" onclick="taskManager.toggleTaskComplete('${task.id}')" 
                                title="${task.status === 'completed' ? 'Mark as pending' : 'Mark as complete'}">
                            <i class="fas ${task.status === 'completed' ? 'fa-undo' : 'fa-check'}"></i>
                        </button>
                        <button class="task-action-btn edit" onclick="taskManager.editTask('${task.id}')" title="Edit task">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="task-action-btn delete" onclick="taskManager.deleteTask('${task.id}')" title="Delete task">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                
                ${task.description ? `<div class="task-description">${this.escapeHtml(task.description)}</div>` : ''}
                
                ${task.deadline ? `
                    <div class="task-deadline ${isOverdue ? 'overdue' : ''}">
                        <i class="fas fa-calendar-alt"></i>
                        ${deadlineText}
                    </div>
                ` : ''}
                
                ${task.duration ? `
                    <div class="task-duration">
                        <i class="fas fa-hourglass-half"></i>
                        ${task.duration}
                    </div>
                ` : ''}
                
                ${task.tags && task.tags.length > 0 ? `
                    <div class="task-tags">
                        ${task.tags.map(tag => `<span class="task-tag">${this.escapeHtml(tag)}</span>`).join('')}
                    </div>
                ` : ''}
            </div>
        `;
    }

    isTaskOverdue(task) {
        if (!task.deadline || task.status === 'completed') return false;
        return new Date(task.deadline) < new Date();
    }

    formatDeadline(deadline) {
        if (!deadline) return '';
        
        const date = new Date(deadline);
        const now = new Date();
        const diff = date - now;
        const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
        
        const formatted = date.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

        if (days < 0) {
            return `${formatted} (${Math.abs(days)} days overdue)`;
        } else if (days === 0) {
            return `${formatted} (Today)`;
        } else if (days === 1) {
            return `${formatted} (Tomorrow)`;
        } else if (days <= 7) {
            return `${formatted} (${days} days left)`;
        }
        
        return formatted;
    }

    updateStats() {
        const total = this.tasks.length;
        const completed = this.tasks.filter(t => t.status === 'completed').length;
        const pending = this.tasks.filter(t => t.status === 'pending').length;
        const overdue = this.tasks.filter(t => this.isTaskOverdue(t)).length;

        document.getElementById('total-tasks').textContent = total;
        document.getElementById('completed-tasks').textContent = completed;
        document.getElementById('pending-tasks').textContent = pending;
        document.getElementById('overdue-tasks').textContent = overdue;
    }

    saveTasks() {
        localStorage.setItem('tasks', JSON.stringify(this.tasks));
    }

    // Modal functions
    openTaskModal() {
        this.resetForm();
        this.currentEditId = null;
        this.currentTags = [];
        document.getElementById('modal-title').innerHTML = '<i class="fas fa-plus-circle"></i> Add New Task';
        document.getElementById('task-modal').classList.add('show');
        document.getElementById('task-title').focus();
    }

    closeTaskModal() {
        document.getElementById('task-modal').classList.remove('show');
        this.resetForm();
    }

    openImportModal() {
        document.getElementById('import-modal').classList.add('show');
    }

    closeImportModal() {
        document.getElementById('import-modal').classList.remove('show');
    }

    showConfirmModal(title, message, onConfirm) {
        document.getElementById('confirm-title').textContent = title;
        document.getElementById('confirm-message').textContent = message;
        document.getElementById('confirm-btn').onclick = () => {
            onConfirm();
            this.closeConfirmModal();
        };
        document.getElementById('confirm-modal').classList.add('show');
    }

    closeConfirmModal() {
        document.getElementById('confirm-modal').classList.remove('show');
    }

    closeAllModals() {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('show');
        });
    }

    resetForm() {
        document.getElementById('task-form').reset();
        document.getElementById('tags-preview').innerHTML = '';
        this.currentTags = [];
        
        // Reset character counters
        document.querySelectorAll('.char-counter').forEach(counter => {
            counter.textContent = counter.textContent.replace(/\d+/, '0');
            counter.style.color = 'var(--text-secondary)';
        });
    }

    // View controls
    setView(view) {
        this.currentView = view;
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === view);
        });
        this.renderTasks();
    }

    // Quick actions
    markAllCompleted() {
        const pendingTasks = this.tasks.filter(t => t.status === 'pending');
        if (pendingTasks.length === 0) {
            this.showNotification('No pending tasks to complete', 'info');
            return;
        }

        this.showConfirmModal(
            'Mark All Complete',
            `Are you sure you want to mark all ${pendingTasks.length} pending tasks as completed?`,
            () => {
                pendingTasks.forEach(task => {
                    task.status = 'completed';
                    task.completedAt = new Date().toISOString();
                });
                this.saveTasks();
                this.renderTasks();
                this.updateStats();
                this.showNotification(`${pendingTasks.length} tasks marked as completed!`, 'success');
            }
        );
    }

    deleteCompleted() {
        const completedTasks = this.tasks.filter(t => t.status === 'completed');
        if (completedTasks.length === 0) {
            this.showNotification('No completed tasks to delete', 'info');
            return;
        }

        this.showConfirmModal(
            'Delete Completed Tasks',
            `Are you sure you want to delete all ${completedTasks.length} completed tasks? This action cannot be undone.`,
            () => {
                this.tasks = this.tasks.filter(t => t.status !== 'completed');
                this.saveTasks();
                this.renderTasks();
                this.updateStats();
                this.showNotification(`${completedTasks.length} completed tasks deleted!`, 'success');
            }
        );
    }

    showOverdue() {
        this.filters.status = 'overdue';
        document.getElementById('status-filter').value = 'overdue';
        this.renderTasks();
        this.showNotification('Showing overdue tasks only', 'info');
    }

    resetFilters() {
        this.filters = {
            search: '',
            category: 'all',
            priority: 'all',
            status: 'all',
            sort: 'deadline'
        };

        // Reset form controls
        document.getElementById('search-input').value = '';
        document.getElementById('category-filter').value = 'all';
        document.getElementById('priority-filter').value = 'all';
        document.getElementById('status-filter').value = 'all';
        document.getElementById('sort-filter').value = 'deadline';

        this.renderTasks();
        this.showNotification('Filters reset', 'info');
    }

    clearSearch() {
        document.getElementById('search-input').value = '';
        this.filters.search = '';
        this.renderTasks();
    }

    // Export functionality
    exportTasks() {
        if (this.tasks.length === 0) {
            this.showNotification('No tasks to export', 'info');
            return;
        }

        const exportData = {
            exportDate: new Date().toISOString(),
            version: '1.0',
            tasks: this.tasks
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], {
            type: 'application/json'
        });
        
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `tasks_export_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showNotification('Tasks exported successfully!', 'success');
    }

    // Import functionality
    handleFileImport(file) {
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                let importedTasks = [];
                
                if (file.type === 'application/json' || file.name.endsWith('.json')) {
                    const data = JSON.parse(e.target.result);
                    importedTasks = Array.isArray(data) ? data : data.tasks || [];
                } else if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
                    importedTasks = this.parseCSV(e.target.result);
                }

                this.importTasks(importedTasks);
                this.closeImportModal();
            } catch (error) {
                this.showNotification('Error importing file: ' + error.message, 'error');
            }
        };
        
        reader.readAsText(file);
    }

    parseCSV(csvText) {
        const lines = csvText.split('\n');
        const headers = lines[0].split(',').map(h => h.trim());
        const tasks = [];

        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim());
            if (values.length >= headers.length && values[0]) {
                const task = {
                    id: 'imported_' + Date.now() + '_' + i,
                    title: values[0],
                    description: values[1] || '',
                    category: values[2] || 'Other',
                    priority: values[3] || 'medium',
                    deadline: values[4] || '',
                    status: values[5] || 'pending',
                    tags: values[6] ? values[6].split(';').map(t => t.trim()) : [],
                    createdAt: new Date().toISOString(),
                    completedAt: null
                };
                tasks.push(task);
            }
        }

        return tasks;
    }

    importTasks(importedTasks) {
        if (!Array.isArray(importedTasks) || importedTasks.length === 0) {
            this.showNotification('No valid tasks found in file', 'error');
            return;
        }

        // Validate and clean imported tasks
        const validTasks = importedTasks.filter(task => {
            return task.title && task.category && task.priority;
        }).map(task => ({
            ...task,
            id: task.id || 'imported_' + Date.now() + '_' + Math.random(),
            status: task.status || 'pending',
            createdAt: task.createdAt || new Date().toISOString(),
            tags: Array.isArray(task.tags) ? task.tags : []
        }));

        this.tasks.push(...validTasks);
        this.saveTasks();
        this.renderTasks();
        this.updateStats();
        this.showNotification(`${validTasks.length} tasks imported successfully!`, 'success');
    }

    downloadTemplate() {
        const template = [
            'title,description,category,priority,deadline,status,tags',
            'Sample Task,Task description,Work,high,2024-12-31T10:00,pending,urgent;important',
            'Meeting Preparation,Prepare slides for quarterly review,Work,medium,2024-12-30T14:00,pending,meeting;quarterly',
            'Grocery Shopping,Buy vegetables and fruits,Personal,low,,pending,shopping;weekly'
        ].join('\n');

        const blob = new Blob([template], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'task_template.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.closeImportModal();
        this.showNotification('Template downloaded!', 'success');
    }

    // Notification system
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        const icon = notification.querySelector('.notification-icon');
        const messageEl = notification.querySelector('.notification-message');

        // Set icon based on type
        const icons = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            info: 'fas fa-info-circle'
        };

        icon.className = `notification-icon ${icons[type] || icons.info}`;
        messageEl.textContent = message;
        notification.className = `notification ${type}`;
        
        notification.classList.add('show');
        
        // Auto hide after 5 seconds
        setTimeout(() => {
            this.hideNotification();
        }, 5000);
    }

    hideNotification() {
        document.getElementById('notification').classList.remove('show');
    }

    // Utility functions
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Initialize sample data if no tasks exist
    initializeSampleData() {
        if (this.tasks.length === 0) {
            const sampleTasks = [
                {
                    id: 'sample_1',
                    title: 'Complete Project Proposal',
                    description: 'Finish the quarterly project proposal for the new client initiative',
                    category: 'Work',
                    priority: 'high',
                    deadline: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
                    duration: '4hours',
                    tags: ['urgent', 'proposal', 'client'],
                    status: 'pending',
                    createdAt: new Date().toISOString(),
                    completedAt: null
                },
                {
                    id: 'sample_2',
                    title: 'Weekly Grocery Shopping',
                    description: 'Buy groceries for the week including vegetables, fruits, and household items',
                    category: 'Personal',
                    priority: 'medium',
                    deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
                    duration: '1hour',
                    tags: ['shopping', 'weekly'],
                    status: 'pending',
                    createdAt: new Date().toISOString(),
                    completedAt: null
                },
                {
                    id: 'sample_3',
                    title: 'Read Chapter 5',
                    description: 'Read and take notes on Chapter 5 of the JavaScript textbook',
                    category: 'Study',
                    priority: 'low',
                    deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
                    duration: '2hours',
                    tags: ['study', 'javascript', 'reading'],
                    status: 'pending',
                    createdAt: new Date().toISOString(),
                    completedAt: null
                }
            ];
            
            this.tasks = sampleTasks;
            this.saveTasks();
        }
    }
}

// Global functions for HTML onclick handlers
function openTaskModal() {
    taskManager.openTaskModal();
}

function closeTaskModal() {
    taskManager.closeTaskModal();
}

function openImportModal() {
    taskManager.openImportModal();
}

function closeImportModal() {
    taskManager.closeImportModal();
}

function closeConfirmModal() {
    taskManager.closeConfirmModal();
}

function exportTasks() {
    taskManager.exportTasks();
}

function markAllCompleted() {
    taskManager.markAllCompleted();
}

function deleteCompleted() {
    taskManager.deleteCompleted();
}

function showOverdue() {
    taskManager.showOverdue();
}

function resetFilters() {
    taskManager.resetFilters();
}

function clearSearch() {
    taskManager.clearSearch();
}

function setView(view) {
    taskManager.setView(view);
}

function downloadTemplate() {
    taskManager.downloadTemplate();
}

function hideNotification() {
    taskManager.hideNotification();
}

document.addEventListener('DOMContentLoaded', function() {
    window.taskManager = new TaskManager();
    
    taskManager.initializeSampleData();
    taskManager.renderTasks();
    taskManager.updateStats();
    
    if (taskManager.tasks.length <= 3) {
        setTimeout(() => {
            taskManager.showNotification('Welcome to Smart Task Manager! Start by creating your first task.', 'info');
        }, 1000);
    }
});

window.addEventListener('beforeunload', function(e) {
    if (taskManager.hasUnsavedChanges) {
        const confirmationMessage = 'You have unsaved changes. Are you sure you want to leave?';
        e.returnValue = confirmationMessage; 
        return confirmationMessage;            
    }
    
});

document.addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        taskManager.saveTasks();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        taskManager.openTaskModal();
    }
    
    // Ctrl/Cmd + E for export
    if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        taskManager.exportTasks();

    }
    
    // Ctrl/Cmd + F for search focus
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        document.getElementById('search-input').focus();
        
    }
});