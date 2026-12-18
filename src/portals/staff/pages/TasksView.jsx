import React, { useMemo, useState } from 'react';
import { ListPlus, CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { Card, PageHeader, StatusBadge, PriorityBadge, Button, IconButton, SelectField, EmptyState } from '../components/ui';
import { TaskFormModal } from '../components/StaffForms';
import { DEPARTMENT_NAMES, TASK_PRIORITIES } from '../data/staffMockData';

const FILTER_TABS = ['All', 'Pending', 'In Progress', 'Completed', 'Overdue'];

export function TasksView({ tasks, setTasks, onAddActivity }) {
  const [tab, setTab] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [formOpen, setFormOpen] = useState(false);
  const [editTask, setEditTask] = useState(null);

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      const matchesTab = tab === 'All' || t.status === tab;
      const matchesPriority = priorityFilter === 'All' || t.priority === priorityFilter;
      const matchesDept = deptFilter === 'All' || t.department === deptFilter;
      return matchesTab && matchesPriority && matchesDept;
    });
  }, [tasks, tab, priorityFilter, deptFilter]);

  const handleSave = (task) => {
    setTasks((prev) => {
      const exists = prev.some((t) => t.id === task.id);
      return exists ? prev.map((t) => (t.id === task.id ? task : t)) : [task, ...prev];
    });
    onAddActivity(editTask ? `Task "${task.title}" updated.` : `Task "${task.title}" created for ${task.department}.`, 'task');
    setFormOpen(false);
    setEditTask(null);
  };

  const complete = (task) => {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: 'Completed' } : t)));
    onAddActivity(`Task "${task.title}" completed.`, 'task');
  };

  const remove = (task) => {
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
  };

  const setStatus = (task, status) => {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status } : t)));
  };

  return (
    <div>
      <PageHeader
        title="Tasks"
        subtitle={`${filtered.length} of ${tasks.length} tasks`}
        actions={<Button icon={ListPlus} onClick={() => { setEditTask(null); setFormOpen(true); }}>Create Task</Button>}
      />

      <div className="flex flex-wrap items-center gap-2 mb-4">
        {FILTER_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
              tab === t ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
            }`}
          >
            {t}
          </button>
        ))}
        <span className="w-px h-5 bg-slate-200 mx-1 hidden sm:block" />
        <SelectField className="w-40" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
          <option value="All">All Priorities</option>
          {TASK_PRIORITIES.map((p) => <option key={p}>{p}</option>)}
        </SelectField>
        <SelectField className="w-44" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
          <option value="All">All Departments</option>
          {DEPARTMENT_NAMES.map((d) => <option key={d}>{d}</option>)}
        </SelectField>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[900px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 bg-slate-50 border-b border-slate-100">
                <th className="py-3 px-4 font-semibold">Task</th>
                <th className="py-3 px-4 font-semibold">Department</th>
                <th className="py-3 px-4 font-semibold">Priority</th>
                <th className="py-3 px-4 font-semibold">Assigned Staff</th>
                <th className="py-3 px-4 font-semibold">Due</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <EmptyState message="No tasks match your filters." />}
              {filtered.map((t) => (
                <tr key={t.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                  <td className="py-3 px-4 max-w-[240px]">
                    <div className="font-semibold text-slate-800 truncate">{t.title}</div>
                    {t.description && <div className="text-xs text-slate-400 mt-0.5 truncate">{t.description}</div>}
                  </td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{t.department}</td>
                  <td className="py-3 px-4"><PriorityBadge priority={t.priority} /></td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{t.assignedStaff}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{t.dueTime}</td>
                  <td className="py-3 px-4">
                    <select
                      value={t.status}
                      onChange={(e) => setStatus(t, e.target.value)}
                      className="text-xs font-semibold text-slate-700 rounded-lg border border-slate-200 px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400/50"
                    >
                      {['Pending', 'In Progress', 'Completed', 'Overdue'].map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1">
                      {t.status !== 'Completed' && <IconButton icon={CheckCircle2} label="Mark complete" onClick={() => complete(t)} />}
                      <IconButton icon={Pencil} label="Edit task" onClick={() => { setEditTask(t); setFormOpen(true); }} />
                      <IconButton icon={Trash2} label="Delete task" onClick={() => remove(t)} className="hover:text-rose-700 hover:bg-rose-50" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <TaskFormModal
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditTask(null); }}
        onSubmit={handleSave}
        initialValue={editTask}
      />
    </div>
  );
}
