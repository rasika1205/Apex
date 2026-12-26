import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog } from '../components/Dialog';
import { Loader } from '../components/Loader';
import { PageHead } from '../components/PageHead';
import { Tiles } from '../components/Tiles';
import { Trouble } from '../components/Trouble';
import { api } from '../lib/api';
import { shortDate, today } from '../lib/format';
import { readEntries, readText } from '../lib/read';
import { useAgent } from '../lib/useAgent';
import { Model } from '../three/Model';
import { Bars3D, MAIN } from '../three/charts/charts';

const STATUSES = [
  { value: 'applied', label: 'Applied', model: 'plane', accent: '#6cbdd0' },
  { value: 'interviewing', label: 'Interviewing', model: 'talk', accent: '#6cc3a2' },
  { value: 'rejected', label: 'Rejected', model: 'puzzle', accent: '#e58496' },
  { value: 'accepted', label: 'Accepted', model: 'trophy', accent: '#e2b865' },
] as const;
type Status = (typeof STATUSES)[number]['value'];

interface Application {
  id: string;
  company: string;
  position: string;
  status: Status;
  applied_date: string;
  notes: string;
}
type Draft = Omit<Application, 'id'> & { id?: string };

const readApplications = (answer: unknown): Application[] => {
  if (!Array.isArray(answer)) throw new Error('The answer is no list');
  return readEntries(answer, 'id', ({ id, company, position, status, applied_date, notes }) => ({
    id: readText(id), company: readText(company), position: readText(position), status: readText(status) as Status, applied_date: readText(applied_date), notes: readText(notes),
  })).filter(({ id }) => id);
};

const COUNT = [{ name: 'Applications', color: MAIN }];
const labelOf = (status: Status) => STATUSES.find(({ value }) => value === status)?.label ?? status;

const EditForm = ({ start, saving, onSave }: { start: Draft; saving: boolean; onSave: (draft: Draft) => void }) => {
  const [draft, setDraft] = useState(start);
  const change = (part: Partial<Draft>) => setDraft((before) => ({ ...before, ...part }));

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    onSave({ ...draft, company: draft.company.trim(), position: draft.position.trim() });
  };

  return (
    <form className="form" onSubmit={save}>
      {!draft.id && (
        <div className="form__pair">
          <div className="field"><label htmlFor="company">Company</label><input id="company" className="input" required value={draft.company} onChange={(event) => change({ company: event.target.value })} /></div>
          <div className="field"><label htmlFor="position">Position</label><input id="position" className="input" required value={draft.position} onChange={(event) => change({ position: event.target.value })} /></div>
        </div>
      )}
      <Tiles label="Status" showLabel name="status" options={STATUSES} value={draft.status} onChange={(status) => change({ status })} />
      {!draft.id && (
        <div className="field"><label htmlFor="date">Applied on</label><input id="date" className="input" type="date" required value={draft.applied_date} onChange={(event) => change({ applied_date: event.target.value })} /></div>
      )}
      <div className="field"><label htmlFor="notes">Notes</label><textarea id="notes" className="input" value={draft.notes} onChange={(event) => change({ notes: event.target.value })} /></div>
      <button type="submit" className="button button--wide" disabled={saving}>{saving ? 'Saving…' : draft.id ? 'Save changes' : 'Add application'}</button>
    </form>
  );
};

const JobTracker = () => {
  const { state, problem, run } = useAgent<Application[]>();
  const [jobs, setJobs] = useState<Application[]>([]);
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const opened = useRef(0); // Counts the dialogs, so that a late answer does not close the next one.

  const load = async () => {
    const list = await run(async () => readApplications(await api('/tracker/jobs')));
    if (list) setJobs(list);
  };
  useEffect(() => { void load(); }, []);

  const count = (status: Status) => jobs.filter((job) => job.status === status).length;
  // Until the list is there, the numbers are unknown and not zero.
  const known = state === 'done';
  const options = [
    { value: 'all', label: 'All', model: 'cabinet', accent: '#6cbdd0', count: known ? jobs.length : '–' } as const,
    ...STATUSES.map((status) => ({ ...status, count: known ? count(status.value) : '–' })),
  ];
  const chart = useMemo(() => STATUSES.map(({ value, label }) => ({ label, values: [count(value)] })), [jobs]);
  const shown = filter === 'all' ? jobs : jobs.filter((job) => job.status === filter);

  const openDialog = (next: 'edit' | 'delete', job: Draft) => {
    opened.current++;
    setDraft(job);
    setSaving(false);
    setDialog(next);
  };

  /** Sends a change and closes the dialog. The buttons wait until it is closed, so that a double click changes nothing twice. */
  const send = async (request: () => Promise<void>, failed: string) => {
    const mine = opened.current;
    setSaving(true);
    try {
      await request();
      if (mine === opened.current) setDialog(null);
    } catch (error) {
      console.error(error);
      toast.error(failed);
      if (mine === opened.current) setSaving(false);
    }
  };

  const save = (next: Draft) => send(async () => {
    if (next.id) {
      await api(`/tracker/jobs/${next.id}`, { method: 'PUT', json: { status: next.status, notes: next.notes } });
      setJobs((before) => before.map((job) => (job.id === next.id ? (next as Application) : job)));
      toast.success('Your changes are saved.');
    } else {
      const { id } = await api<{ id: string }>('/tracker/jobs', { json: next });
      setJobs((before) => [{ ...next, id }, ...before]);
      toast.success('Your application is on the list.');
    }
  }, 'Saving did not work. Please try again.');

  const remove = ({ id }: Draft) => send(async () => {
    await api(`/tracker/jobs/${id}`, { method: 'DELETE' });
    setJobs((before) => before.filter((job) => job.id !== id));
    toast.success('The application is deleted.');
  }, 'Deleting did not work. Please try again.');

  return (
    <>
      <PageHead title="Job Tracker">Every application in one place, from the first click to the signed contract.</PageHead>

      <div className="rise" style={{ '--i': 4 } as React.CSSProperties}>
        <Tiles label="Show applications" name="filter" options={options} value={filter} onChange={setFilter} />
      </div>

      <div className="columns columns--wide-left tracker rise" data-state={state} style={{ '--i': 5 } as React.CSSProperties}>
        <section className="panel tracker__list" aria-labelledby="applications" aria-busy={state === 'busy'}>
          <header>
            <h2 id="applications">{filter === 'all' ? 'All applications' : labelOf(filter)}</h2>
            <button type="button" className="button button--small" aria-label="Add application" onClick={() => openDialog('edit', { company: '', position: '', status: 'applied', applied_date: today(), notes: '' })}><Plus /> <b>Add<span> application</span></b></button>
          </header>
          {state === 'busy' && <Loader>Opening the drawers…</Loader>}
          {state === 'failed' && <Trouble onRetry={() => void load()}>{problem ?? 'Your applications could not be loaded.'}</Trouble>}
          {known && shown.length === 0 && (
            <div className="nothing">
              <Model name="cabinet" accent="#6cbdd0" size={130} alive />
              <p>{jobs.length ? 'No application has this status.' : 'Nothing here yet. Add your first application.'}</p>
            </div>
          )}
          {known && shown.length > 0 && (
            <table>
              <thead><tr><th scope="col">Application</th><th scope="col">Status</th><th scope="col">Applied</th><th scope="col"><span className="unseen">Actions</span></th></tr></thead>
              <tbody>
                {shown.map((job) => (
                  <tr key={job.id}>
                    <th scope="row"><strong>{job.position}</strong>{job.company}{job.notes && <small>{job.notes}</small>}</th>
                    <td><span className="mark" data-mark={job.status}>{labelOf(job.status)}</span></td>
                    <td>{shortDate(job.applied_date)}</td>
                    <td>
                      <button type="button" className="side__icon" title="Edit" aria-label={`Edit ${job.position}, ${job.company}`} onClick={() => openDialog('edit', job)}><Pencil /></button>
                      <button type="button" className="side__icon" title="Delete" aria-label={`Delete ${job.position}, ${job.company}`} onClick={() => openDialog('delete', job)}><Trash2 /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        {known && (
          <section className="panel rise" style={{ '--i': 0 } as React.CSSProperties}>
            <Bars3D title="Where they stand" note="Applications by status" data={chart} series={COUNT} first="Status" height={300} />
          </section>
        )}
      </div>

      {draft && (
        <Dialog
          open={dialog === 'edit'}
          onClose={() => setDialog(null)}
          title={draft.id ? draft.position : 'New application'}
          note={draft.id ? `${draft.company}, applied on ${shortDate(draft.applied_date)}` : 'Where did you apply?'}
          model="cabinet"
          accent="#6cbdd0"
        >
          <EditForm key={draft.id ?? 'new'} start={draft} saving={saving} onSave={(next) => void save(next)} />
        </Dialog>
      )}
      {draft && (
        <Dialog
          open={dialog === 'delete'}
          onClose={() => setDialog(null)}
          title="Delete this application?"
          note={`${draft.position}, ${draft.company}. You cannot undo this.`}
          model="alert"
          accent="#e58496"
        >
          <div className="buttons">
            <button type="button" className="button" disabled={saving} onClick={() => void remove(draft)}>Delete</button>
            <button type="button" className="button button--quiet" onClick={() => setDialog(null)}>Keep it</button>
          </div>
        </Dialog>
      )}
    </>
  );
};

export default JobTracker;
