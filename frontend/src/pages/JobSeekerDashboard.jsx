import { useEffect, useState } from 'react';
import api from '../services/api';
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

  const [mpesaForm, setMpesaForm] = useState({ phoneNumber: '', amount: '1' });
  const [mpesaStatus, setMpesaStatus] = useState('');

  const fetchPortfolio = async () => {
    const { data } = await api.get('/portfolio/me');
    setSkills(data.skills || []);
    setProjects(data.projects || []);
  };

  useEffect(() => {
    fetchPortfolio();
  }, []);

  const handleSkillSubmit = async (e) => {
    e.preventDefault();
    if (editingSkillId) {
      const { data } = await api.put(`/portfolio/skills/${editingSkillId}`, skillForm);
      setSkills(data);
      setEditingSkillId(null);
    } else {
      const { data } = await api.post('/portfolio/skills', skillForm);
      setSkills(data);
    }
    setSkillForm({ name: '', level: 'Intermediate' });
  };

  const handleDeleteSkill = async (id) => {
    const { data } = await api.delete(`/portfolio/skills/${id}`);
    setSkills(data);
  };

  const handleProjectSubmit = async (e) => {
    e.preventDefault();
    if (editingProjectId) {
      const { data } = await api.put(`/portfolio/projects/${editingProjectId}`, projectForm);
      setProjects(data);
      setEditingProjectId(null);
    } else {
      const { data } = await api.post('/portfolio/projects', projectForm);
      setProjects(data);
    }
    setProjectForm({ title: '', description: '', technologies: '', projectLink: '' });
  };

  const handleDeleteProject = async (id) => {
    const { data } = await api.delete(`/portfolio/projects/${id}`);
    setProjects(data);
  };

  const handleMpesaPay = async (e) => {
    e.preventDefault();
    setMpesaStatus('Sending STK Push...');
    try {
      const { data } = await api.post('/mpesa/stkpush', mpesaForm);
      setMpesaStatus(`Success: ${data.message} (Checkout ID: ${data.checkoutRequestID})`);
    } catch (err) {
      setMpesaStatus(`Error: ${err.response?.data?.message || err.message}`);
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Job Seeker Portfolio — {user?.name}</h2>
        <button onClick={logout}>Logout</button>
      </header>

      <section style={{ marginTop: '1.5rem' }}>
        <h3>Skills Management</h3>
        <form onSubmit={handleSkillSubmit} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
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
            <li key={s._id} style={{ marginBottom: '0.4rem' }}>
              <strong>{s.name}</strong> ({s.level}){' '}
              <button onClick={() => { setEditingSkillId(s._id); setSkillForm({ name: s.name, level: s.level }); }}>Edit</button>{' '}
              <button onClick={() => handleDeleteSkill(s._id)}>Delete</button>
            </li>
          ))}
        </ul>
      </section>

      <section style={{ marginTop: '2rem' }}>
        <h3>Projects Management</h3>
        <form onSubmit={handleProjectSubmit} style={{ display: 'grid', gap: '0.5rem', marginBottom: '1rem' }}>
          <input
            placeholder="Project title"
            value={projectForm.title}
            onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
            required
          />
          <textarea
            placeholder="Project description"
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
            placeholder="Project link (optional)"
            value={projectForm.projectLink}
            onChange={(e) => setProjectForm({ ...projectForm, projectLink: e.target.value })}
          />
          <button type="submit">{editingProjectId ? 'Update Project' : 'Add Project'}</button>
        </form>
        {projects.map((p) => (
          <div key={p._id} style={{ border: '1px solid #ddd', padding: '0.75rem', marginBottom: '0.75rem' }}>
            <h4>{p.title}</h4>
            <p>{p.description}</p>
            <p><small>Tech: {(p.technologies || []).join(', ')}</small></p>
            {p.projectLink && <p><a href={p.projectLink} target="_blank" rel="noreferrer">{p.projectLink}</a></p>}
            <button onClick={() => {
              setEditingProjectId(p._id);
              setProjectForm({
                title: p.title,
                description: p.description,
                technologies: (p.technologies || []).join(', '),
                projectLink: p.projectLink || '',
              });
            }}>Edit</button>{' '}
            <button onClick={() => handleDeleteProject(p._id)}>Delete</button>
          </div>
        ))}
      </section>

      <section style={{ marginTop: '2rem', borderTop: '1px solid #ccc', paddingTop: '1rem' }}>
        <h3>Safaricom M-Pesa Payment (Daraja STK Push)</h3>
        <form onSubmit={handleMpesaPay} style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            placeholder="Phone (e.g. 0712345678)"
            value={mpesaForm.phoneNumber}
            onChange={(e) => setMpesaForm({ ...mpesaForm, phoneNumber: e.target.value })}
            required
          />
          <input
            type="number"
            min="1"
            placeholder="Amount (KES)"
            value={mpesaForm.amount}
            onChange={(e) => setMpesaForm({ ...mpesaForm, amount: e.target.value })}
            required
          />
          <button type="submit">Pay with M-Pesa</button>
        </form>
        {mpesaStatus && <p style={{ marginTop: '0.5rem' }}>{mpesaStatus}</p>}
      </section>
    </div>
  );
}
