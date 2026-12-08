import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { messageAPI, projectAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';

const MessagesPage = () => {
  const { user, showToast } = useAuth();
  const [searchParams] = useSearchParams();
  const [messages, setMessages] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [projects, setProjects] = useState([]);
  const [channel, setChannel] = useState('DIRECT');
  const [recipientId, setRecipientId] = useState('');
  const [contactSearch, setContactSearch] = useState('');
  const [projectId, setProjectId] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const availableProjects = projects.filter(project => ['ACTIVE', 'ON_HOLD', 'COMPLETED'].includes(project.status));

  const load = async () => {
    setLoading(true);
    try {
      const [messageResponse, contactResponse, projectResponse] = await Promise.all([
        messageAPI.getAll(),
        messageAPI.getContacts(),
        projectAPI.getAll()
      ]);
      if (messageResponse.data?.success) setMessages(messageResponse.data.messages || []);
      if (contactResponse.data?.success) setContacts(contactResponse.data.contacts || []);
      if (projectResponse.data?.success) setProjects(projectResponse.data.projects || []);
    } catch (error) {
      showToast(
        error.code === 'ECONNABORTED'
          ? 'Loading conversations timed out. Check the backend server and refresh.'
          : error.response?.data?.message || 'Unable to load conversations.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const contactFromUrl = searchParams.get('recipient');
  useEffect(() => {
    if (contactFromUrl && contacts.some(contact => String(contact._id) === contactFromUrl)) {
      setRecipientId(contactFromUrl);
      setChannel('DIRECT');
    }
  }, [contactFromUrl, contacts]);

  const matchingContacts = useMemo(() => {
    const search = contactSearch.trim().toLowerCase();
    if (!search) return contacts;
    return contacts.filter(contact =>
      [contact.name, contact.email, contact.employeeCode, contact.designation, contact.role]
        .some(value => String(value || '').toLowerCase().includes(search))
    );
  }, [contacts, contactSearch]);

  const selectedContact = contacts.find(contact => String(contact._id) === recipientId);

  const visibleMessages = useMemo(() => messages.filter(message => {
    if (message.channel !== channel) return false;
    if (channel === 'DIRECT' && recipientId) {
      const currentId = String(user?._id);
      return (
        (String(message.senderId) === currentId && String(message.recipientId) === recipientId) ||
        (String(message.recipientId) === currentId && String(message.senderId) === recipientId)
      );
    }
    if (channel === 'PROJECT' && projectId) return String(message.projectId) === projectId;
    return true;
  }), [messages, channel, recipientId, projectId, user?._id]);

  const send = async (event) => {
    event.preventDefault();
    if (channel === 'DIRECT' && !recipientId) {
      showToast('Select a teammate to message.', 'error');
      return;
    }
    if (channel === 'PROJECT' && !projectId) {
      showToast('Select a project discussion.', 'error');
      return;
    }
    setSending(true);
    try {
      const response = await messageAPI.send({
        channel,
        content,
        ...(channel === 'DIRECT' ? { recipientId } : {}),
        ...(channel === 'PROJECT' ? { projectId } : {})
      });
      if (!response.data?.success) throw new Error(response.data?.message || 'Message could not be sent.');
      setMessages(current => [...current, response.data.message]);
      setContent('');
    } catch (error) {
      showToast(error.response?.data?.message || error.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-light-surface-container-low dark:bg-dark-surface">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar />
        <main className="p-4 lg:p-8 max-w-[1100px] w-full mx-auto flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-headline text-xl lg:text-2xl font-bold">Team Communication</h1>
              <p className="text-xs text-light-on-surface-variant mt-1">Persistent direct messages, department conversations, and project discussions.</p>
            </div>
          </div>

          <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm overflow-hidden">
            <div className="p-4 border-b border-light-outline-variant dark:border-dark-outline flex flex-col sm:flex-row gap-3">
              <div className="flex gap-2">
                {[
                  ['DIRECT', 'Private messages'],
                  ['DEPARTMENT', 'Department chat'],
                  ['PROJECT', 'Project discussions']
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setChannel(value)}
                    className={`px-3 py-2 rounded-md text-xs font-semibold ${channel === value ? 'bg-light-primary text-white' : 'border border-light-outline dark:border-dark-outline'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {channel === 'DIRECT' && (
                <div className="sm:ml-auto w-full sm:max-w-sm flex flex-col gap-2">
                  <input
                    type="search"
                    value={contactSearch}
                    onChange={(event) => setContactSearch(event.target.value)}
                    placeholder="Search teammates by name, role, or email"
                    className="h-9 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs"
                    aria-label="Search teammates"
                  />
                  <div className="max-h-36 overflow-y-auto rounded-md border border-light-outline-variant dark:border-dark-outline divide-y divide-light-outline-variant dark:divide-dark-outline">
                    {matchingContacts.map(contact => (
                      <button
                        key={contact._id}
                        type="button"
                        onClick={() => setRecipientId(String(contact._id))}
                        className={`w-full px-3 py-2 text-left text-xs ${recipientId === String(contact._id) ? 'bg-light-primary-container text-light-on-primary-container' : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface'}`}
                      >
                        <span className="block font-semibold">{contact.name} · {contact.designation || contact.role}</span>
                        <span className="block text-[10px] opacity-75">{contact.email}{contact.employeeCode ? ` · ${contact.employeeCode}` : ''}</span>
                      </button>
                    ))}
                    {contacts.length === 0 && (
                      <p className="px-3 py-3 text-xs text-light-on-surface-variant">
                        No active teammates are assigned to your department yet. Ask your admin to add or assign existing employees to this department.
                      </p>
                    )}
                    {contacts.length > 0 && matchingContacts.length === 0 && (
                      <p className="px-3 py-3 text-xs text-light-on-surface-variant">No teammates match that search.</p>
                    )}
                  </div>
                  {selectedContact && (
                    <p className="text-[10px] text-light-on-surface-variant">
                      Chatting with {selectedContact.name} · {selectedContact.email}
                      {selectedContact.employeeCode ? ` · ${selectedContact.employeeCode}` : ''}
                      {selectedContact.phone ? ` · ${selectedContact.phone}` : ''}
                      {selectedContact.workLocation ? ` · ${selectedContact.workLocation}` : ''}
                    </p>
                  )}
                </div>
              )}
              {channel === 'PROJECT' && (
                <select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="sm:ml-auto h-9 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs">
                  <option value="">Select a project</option>
                  {availableProjects.map(project => <option key={project._id} value={project._id}>{project.title}</option>)}
                </select>
              )}
              <button type="button" onClick={load} className="sm:ml-auto h-9 px-3 rounded-md border border-light-outline dark:border-dark-outline text-xs font-semibold">
                Refresh
              </button>
            </div>

            <div className="min-h-[320px] max-h-[55vh] overflow-y-auto p-4 flex flex-col gap-3">
              {loading ? (
                <p className="m-auto text-xs text-light-on-surface-variant">Loading messages...</p>
              ) : channel === 'PROJECT' && availableProjects.length === 0 ? (
                <p className="m-auto max-w-md text-center text-xs text-light-on-surface-variant">
                  No active projects are assigned to your account yet. Ask your manager to assign you a project or task, or use Private messages to contact a teammate.
                </p>
              ) : channel === 'PROJECT' && !projectId ? (
                <p className="m-auto text-xs text-light-on-surface-variant">Select a project to view its discussion.</p>
              ) : visibleMessages.length === 0 ? (
                <p className="m-auto text-xs text-light-on-surface-variant">No messages here yet. Start the conversation below.</p>
              ) : visibleMessages.map(message => {
                const ownMessage = String(message.senderId) === String(user?._id);
                return (
                  <div key={message._id} className={`max-w-[85%] rounded-lg p-3 text-xs ${ownMessage ? 'self-end bg-light-primary text-white' : 'self-start bg-light-surface-container-low dark:bg-dark-surface'}`}>
                    <div className="flex items-center justify-between gap-4 mb-1">
                      <span className="font-semibold">{ownMessage ? 'You' : message.senderName}</span>
                      <time className={`text-[10px] ${ownMessage ? 'text-white/70' : 'text-light-on-surface-variant'}`}>{new Date(message.createdAt).toLocaleString()}</time>
                    </div>
                    {message.channel === 'PROJECT' && <p className="text-[10px] opacity-75 mb-1">{message.projectTitle}</p>}
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                  </div>
                );
              })}
            </div>

            <form onSubmit={send} className="p-4 border-t border-light-outline-variant dark:border-dark-outline flex gap-2">
              <textarea
                rows={2}
                required
                maxLength={4000}
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder={channel === 'PROJECT' && !projectId ? 'Select an assigned project to message...' : channel === 'DEPARTMENT' ? 'Share with your department...' : 'Write a message...'}
                disabled={channel === 'PROJECT' && !projectId}
                className="flex-1 p-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs resize-y"
              />
              <button type="submit" disabled={sending || (channel === 'PROJECT' && !projectId)} className="self-end px-4 py-2.5 rounded-md bg-light-primary text-white text-xs font-semibold disabled:opacity-50">
                {sending ? 'Sending...' : 'Send'}
              </button>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
};

export default MessagesPage;
