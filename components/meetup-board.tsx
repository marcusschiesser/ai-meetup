'use client';

import { useEffect, useRef, useState } from 'react';
import useSWR from 'swr';
import {
  ArrowUp,
  CalendarDays,
  Check,
  LockKeyhole,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  addTopic,
  deleteTopic,
  editTopic,
  organizerLogin,
  organizerLogout,
  setVote,
} from '@/app/actions';
import { linkify } from '@/lib/linkify';
import type { ActionResult, Board, Topic } from '@/lib/types';

type Modal =
  | { action: 'add' }
  | { action: 'organizer' }
  | { action: 'edit'; topic: Topic }
  | { action: 'delete'; topic: Topic }
  | null;

const siteUrl = 'https://ai-meetup-self.vercel.app';
const mapsUrl = 'https://maps.app.goo.gl/pr7x8Z2GJoqRadgPA';

async function fetchBoard(url: string): Promise<Board> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok)
    throw new Error('The board is temporarily unavailable. Please try again.');
  return response.json();
}

function LinkedText({ text }: { text: string }) {
  return linkify(text).map((part, index) =>
    part.href ? (
      <a
        key={index}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
      >
        {part.text}
      </a>
    ) : (
      part.text
    ),
  );
}

export function MeetupBoard() {
  const { data, error, isLoading, mutate } = useSWR<Board>(
    '/api/board',
    fetchBoard,
    {
      refreshInterval: 15000,
      revalidateOnFocus: true,
      shouldRetryOnError: false,
    },
  );
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyVote, setBusyVote] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function vote(topic: Topic) {
    if (busyVote) return;
    setBusyVote(topic.id);
    setActionError('');
    try {
      const result = await setVote(topic.id, !topic.voted);
      if (!result.ok) setActionError(result.error);
      else {
        await mutate();
        setNotice(topic.voted ? 'Vote removed.' : 'Your vote is in.');
      }
    } catch {
      setActionError('Your vote couldn’t be saved. Please try again.');
    } finally {
      setBusyVote(null);
    }
  }
  async function logout() {
    setLoggingOut(true);
    try {
      const result = await organizerLogout();
      if (!result.ok) setActionError(result.error);
      else {
        await mutate();
        setNotice('Signed out.');
      }
    } catch {
      setActionError('Couldn’t sign out. Please try again.');
    } finally {
      setLoggingOut(false);
    }
  }
  function toggleDescription(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="page">
      <header className="event">
        <div className="event-text">
          <h1>AI Engineering Meetup</h1>
          <p className="event-line">
            <CalendarDays size={18} aria-hidden="true" />
            <span>
              Every Thursday at <strong>5:30 pm</strong>
            </span>
          </p>
          <a
            className="event-line"
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MapPin size={18} aria-hidden="true" />
            <span>
              4Seas Nimman Coliving Coworking Space, Chiang Mai
              <br />
              3rd floor conference room
            </span>
          </a>
        </div>
        <figure className="qr">
          <img
            src="/meetup-qr.svg"
            width={185}
            height={185}
            alt={`QR code for ${siteUrl}`}
          />
          <figcaption>Scan to vote</figcaption>
        </figure>
      </header>

      <main className="topics" aria-labelledby="topics-title">
        <div className="topics-header">
          <div>
            <h2 id="topics-title">Topics</h2>
            <p>Vote for what we talk about next.</p>
          </div>
          <button
            className="button primary"
            onClick={() => setModal({ action: 'add' })}
          >
            <Plus size={18} aria-hidden="true" />
            Suggest
          </button>
        </div>

        {actionError ? (
          <div className="banner" role="alert">
            <span>{actionError}</span>
            <button
              className="icon-button"
              aria-label="Dismiss error"
              onClick={() => setActionError('')}
            >
              <X size={16} />
            </button>
          </div>
        ) : null}
        {error ? (
          <div className="banner" role="alert">
            <span>
              {data
                ? 'Couldn’t refresh the board. Showing the last update.'
                : error.message}
            </span>
            <button className="text-button" onClick={() => void mutate()}>
              Try again
            </button>
          </div>
        ) : null}
        {isLoading ? (
          <p className="status-line" role="status">
            <span className="spinner" />
            Loading topics…
          </p>
        ) : null}

        {data && !data.topics.length ? (
          <div className="empty">
            <p>No topics yet.</p>
            <button
              className="text-button"
              onClick={() => setModal({ action: 'add' })}
            >
              Suggest the first one
            </button>
          </div>
        ) : null}

        {data?.topics.length ? (
          <ol className="topic-list">
            {data.topics.map((topic) => {
              const long = topic.description.length > 400;
              return (
                <li className="topic" key={topic.id}>
                  <button
                    className={`vote ${topic.voted ? 'voted' : ''}`}
                    disabled={!!busyVote}
                    aria-pressed={topic.voted}
                    aria-label={`${topic.voted ? 'Remove vote from' : 'Vote for'} topic by ${topic.firstName}: ${topic.description.slice(0, 60)}`}
                    onClick={() => void vote(topic)}
                  >
                    <ArrowUp size={18} strokeWidth={2.2} aria-hidden="true" />
                    <span>{topic.voteCount}</span>
                  </button>
                  <div className="topic-body">
                    <p
                      className={`topic-text ${long && !expanded.has(topic.id) ? 'clamped' : ''}`}
                    >
                      <LinkedText text={topic.description} />
                    </p>
                    {long ? (
                      <button
                        className="text-button"
                        aria-expanded={expanded.has(topic.id)}
                        onClick={() => toggleDescription(topic.id)}
                      >
                        {expanded.has(topic.id) ? 'Show less' : 'Read more'}
                      </button>
                    ) : null}
                    <p className="topic-author">{topic.firstName}</p>
                  </div>
                  {data.organizer ? (
                    <div className="topic-controls">
                      <button
                        className="icon-button"
                        aria-label={`Edit topic by ${topic.firstName}`}
                        onClick={() => setModal({ action: 'edit', topic })}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        className="icon-button danger"
                        aria-label={`Delete topic by ${topic.firstName}`}
                        onClick={() => setModal({ action: 'delete', topic })}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : null}
      </main>

      <footer className="footer">
        <span>No account needed. One vote per topic.</span>
        {data?.organizer ? (
          <button
            className="text-button muted"
            disabled={loggingOut}
            onClick={() => void logout()}
          >
            Organizer · Sign out
          </button>
        ) : (
          <button
            className="text-button muted"
            onClick={() => setModal({ action: 'organizer' })}
          >
            <LockKeyhole size={13} aria-hidden="true" />
            Organizer
          </button>
        )}
      </footer>

      <div
        className={`toast ${notice ? 'visible' : ''}`}
        role="status"
        aria-live="polite"
      >
        {notice ? (
          <>
            <Check size={16} />
            {notice}
          </>
        ) : null}
      </div>
      {modal ? (
        <TopicDialog
          modal={modal}
          onClose={() => setModal(null)}
          onSuccess={async (message) => {
            setModal(null);
            setNotice(message);
            await mutate();
          }}
        />
      ) : null}
    </div>
  );
}

const copy = {
  add: {
    title: 'Suggest a topic',
    description: 'A question, an idea, or a link worth discussing.',
    submit: 'Add topic',
    done: 'Your topic is on the board.',
  },
  edit: {
    title: 'Edit topic',
    description: 'Votes are kept.',
    submit: 'Save changes',
    done: 'Changes saved.',
  },
  delete: {
    title: 'Delete this topic?',
    description: 'This permanently removes the topic and its votes.',
    submit: 'Delete topic',
    done: 'Topic removed.',
  },
  organizer: {
    title: 'Organizer sign-in',
    description: 'Enter the organizer code to edit and delete topics.',
    submit: 'Sign in',
    done: 'Signed in as organizer.',
  },
};

function TopicDialog({
  modal,
  onClose,
  onSuccess,
}: {
  modal: Exclude<Modal, null>;
  onClose: () => void;
  onSuccess: (message: string) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const editing = modal.action === 'edit' ? modal.topic : null;
  const [count, setCount] = useState(editing?.description.length ?? 0);
  const text = copy[modal.action];
  const hasTopicFields = modal.action === 'add' || modal.action === 'edit';

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    setFields({});
    const form = Object.fromEntries(new FormData(event.currentTarget));
    try {
      let result: ActionResult;
      if (modal.action === 'delete') result = await deleteTopic(modal.topic.id);
      else if (modal.action === 'edit')
        result = await editTopic(modal.topic.id, form);
      else if (modal.action === 'add') result = await addTopic(form);
      else result = await organizerLogin(form.code);
      if (!result.ok) {
        setError(result.error);
        setFields(result.fields ?? {});
      } else await onSuccess(text.done);
    } catch {
      setError('Couldn’t connect. Your text is still here—please try again.');
    } finally {
      setPending(false);
    }
  }
  const fieldError = (name: string) =>
    fields[name] ? (
      <span className="field-error" id={`${name}-error`}>
        {fields[name]}
      </span>
    ) : null;

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby="dialog-title"
      aria-describedby="dialog-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
      onClick={(event) => {
        if (event.target === dialog.current && !pending) {
          const r = dialog.current.getBoundingClientRect();
          if (
            event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <button
        className="icon-button dialog-close"
        type="button"
        aria-label="Close dialog"
        disabled={pending}
        onClick={onClose}
      >
        <X size={20} />
      </button>
      <h2 id="dialog-title">{text.title}</h2>
      <p id="dialog-description" className="dialog-description">
        {text.description}
      </p>
      <form onSubmit={submit}>
        <fieldset disabled={pending}>
          {modal.action === 'delete' ? (
            <blockquote className="delete-preview">
              {modal.topic.description}
            </blockquote>
          ) : null}
          {hasTopicFields ? (
            <>
              <label htmlFor="firstName">
                {editing ? 'First name' : 'Your first name'}
                <input
                  autoFocus
                  id="firstName"
                  name="firstName"
                  defaultValue={editing?.firstName ?? ''}
                  autoComplete="given-name"
                  required
                  maxLength={80}
                  aria-invalid={!!fields.firstName}
                  aria-describedby={
                    fields.firstName ? 'firstName-error' : undefined
                  }
                />
                {fieldError('firstName')}
              </label>
              <label htmlFor="description">
                Topic
                <textarea
                  id="description"
                  name="description"
                  defaultValue={editing?.description ?? ''}
                  placeholder="What would you like to discuss? Links are welcome."
                  required
                  maxLength={5000}
                  rows={6}
                  onChange={(e) => setCount(e.target.value.length)}
                  aria-invalid={!!fields.description}
                  aria-describedby={
                    fields.description ? 'description-error' : undefined
                  }
                />
                {fieldError('description')}
                <span className="field-hint">
                  {count.toLocaleString()} / 5,000
                </span>
              </label>
            </>
          ) : null}
          {modal.action === 'organizer' ? (
            <label htmlFor="code">
              Organizer code
              <input
                autoFocus
                id="code"
                name="code"
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
                aria-invalid={!!fields.code}
              />
              {fieldError('code')}
            </label>
          ) : null}
        </fieldset>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="dialog-actions">
          <button
            className="button secondary"
            type="button"
            disabled={pending}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className={`button ${modal.action === 'delete' ? 'destructive' : 'primary'}`}
            disabled={pending}
            type="submit"
          >
            {pending ? (
              <>
                <span className="spinner" />
                Saving…
              </>
            ) : (
              text.submit
            )}
          </button>
        </div>
      </form>
    </dialog>
  );
}
