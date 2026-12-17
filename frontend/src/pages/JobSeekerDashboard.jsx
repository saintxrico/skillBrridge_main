import React, { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function JobSeekerDashboard() {
  const { user, logout } = useAuth();
  const [skills, setSkills] = useState([]);
  const [projects, setProjects] = useState([]);
  const [skillForm, setSkillForm] = useState({ name: '', level: 'Intermediate' });
  const [editingSkillId, setEditingSkillId] = useState(null);
  const [projectForm, setProjectForm] = useState({
    title: '',
    description: '',
    technologies: '',
    projectLink: '',
  });
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [mpesa, setMpesa] = useState({ phoneNumber: '254708374149', amount: 1 });
  const [mpesaStatus, setMpesaStatus] = useState('');

  const loadPortfolio = async () => {
    const [sRes, pRes] = await Promise.all([
      api.get('/portfolio/skills'),
      api.get('/portfolio/projects'),
    ]);
    setSkills(sRes.data);
    setProjects(pRes.data);
  };

  useEffect(() => {
    loadPortfolio();
  }, []);

  const submitSkill = async (e) => {
    e.preventDefault();
    if (editingSkillId) {
      await api.put(`/portfolio/skills/${editingSkillId}`, skillForm);
      setEditingSkillId(null);
    } else {
      await api.post('/portfolio/skills', skillForm);
    }
    setSkillForm({ name: '', level: 'Intermediate' });
    loadPortfolio();
  };

  const deleteSkill = async (id) => {
    await api.delete(`/portfolio/skills/${id}`);
    loadPortfolio();
  };

  const submitProject = async (e) => {
    e.preventDefault();
    if (editingProjectId) {
      await api.put(`/portfolio/projects/${editingProjectId}`, projectForm);
      setEditingProjectId(null);
    } else {
      await api.post('/portfolio/projects', projectForm);
    }
    setProjectForm({ title: '', description: '', technologies: '', projectLink: '' });
    loadPortfolio();
  };

  const deleteProject = async (id) => {
    await api.delete(`/portfolio/projects/${id}`);
    loadPortfolio();
  };

  const triggerStkPush = async (e) => {
    e.preventDefault();
    setMpesaStatus('Sending STK Push...');
    try {
      const { data } = await api.post('/mpesa/stkpush', mpesa);
      setMpesaStatus(`${data.message} (CheckoutRequestID: ${data.checkoutRequestID})`);
    } catch (err) {
      setMpesaStatus(err.response?.data?.message || 'STK Push failed');
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: '2rem auto', fontFamily: 'sans-serif', padding: '0 1rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Job Seeker Dashboard — {user?.name}</h2>
        <button onClick={logout}>Logout</button>
      </header>

      <section style={{ marginTop: 24 }}>
        <h3>Skills Management</h3>
        <form onSubmit={submitSkill} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <input
            placeholder="Skill name (e.g. React)"
            value={skillForm.name}
            onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
            required
          />
          <select
            value={skillForm.level}
            onChange={(e) => setSkillForm({ ...skillForm, level: e.target.value })}
          >
            <option>Beginner</option>
            <option>Intermediate</option>
            <option>Advanced</option>
            <option>Expert</option>
          </select>
          <button type="submit">{editingSkillId ? 'Update Skill' : 'Add Skill'}</button>
        </form>
        <ul>
          {skills.map((s) => (
            <li key={s._id} style={{ marginBottom: 6 }}>
              <strong>{s.name}</strong> ({s.level}){' '}
              <button
                onClick={() => {
                  setEditingSkillId(s._id);
                  setSkillForm({ name: s.name, level: s.level });
                }}
              >
                Edit
              </button>{' '}
              <button onClick={() => deleteSkill(s._id)}>Delete</button>
            </li>
          ))}
        </ul>
      </section>

      <section style={{ marginTop: 32 }}>
        <h3>Projects Management</h3>
        <form onSubmit={submitProject} style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
          <input
            placeholder="Project Title"
            value={projectForm.title}
            onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
            required
          />
          <textarea
            placeholder="Project Description"
            value={projectForm.description}
            onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
            required
          />
          <input
            placeholder="Technologies (comma-separated, e.g. React, Node.js, MongoDB)"
            value={projectForm.technologies}
            onChange={(e) => setProjectForm({ ...projectForm, technologies: e.target.value })}
          />
          <input
            placeholder="Project Link (optional)"
            value={projectForm.projectLink}
            onChange={(e) => setProjectForm({ ...projectForm, projectLink: e.target.value })}
          />
          <button type="submit">{editingProjectId ? 'Update Project' : 'Add Project'}</button>
        </form>
        <ul>
          {projects.map((p) => (
            <li key={p._id} style={{ marginBottom: 12 }}>
              <strong>{p.title}</strong> — {p.description}
              <br />
              <small>Tech: {(p.technologies || []).join(', ')}</small>{' '}
              {p.projectLink && (
                <>
                  | <a href={p.projectLink} target="_blank" rel="noreferrer">View</a>
                </>
              )}
              <br />
              <button
                onClick={() => {
                  setEditingProjectId(p._id);
                  setProjectForm({
                    title: p.title,
                    description: p.description,
                    technologies: (p.technologies || []).join(', '),
                    projectLink: p.projectLink || '',
                  });
                }}
              >
                Edit
              </button>{' '}
              <button onClick={() => deleteProject(p._id)}>Delete</button>
            </li>
          ))}
        </ul>
      </section>

      <section style={{ marginTop: 32, padding: 16, border: '1px solid #ddd', borderRadius: 8 }}>
        <h3>Safaricom M-Pesa STK Push (Portfolio Verification Fee)</h3>
        <form onSubmit={triggerStkPush} style={{ display: 'flex', gap: 8 }}>
          <input
            placeholder="Phone (2547XXXXXXXX)"
            value={mpesa.phoneNumber}
            onChange={(e) => setMpesa({ ...mpesa, phoneNumber: e.target.value })}
            required
          />
          <input
            type="number"
            min="1"
            value={mpesa.amount}
            onChange={(e) => setMpesa({ ...mpesa, amount: Number(e.target.value) })}
            required
          />
          <button type="submit">Pay with M-Pesa</button>
        </form>
        {mpesaStatus && <p>{mpesaStatus}</p>}
      </section>
    </div>
  );
}
