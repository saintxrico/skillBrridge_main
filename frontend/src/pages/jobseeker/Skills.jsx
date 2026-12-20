import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import axios from "axios";
import toast from "react-hot-toast";
import { MdCode, MdSchool, MdEdit, MdDelete } from "react-icons/md";

const LEVELS = ["Beginner", "Intermediate", "Advanced", "Expert"];

const emptySkill = { name: "", level: "Intermediate" };
const emptyProject = { title: "", description: "", technologies: "", link: "" };

const levelColor = {
    Beginner: "secondary",
    Intermediate: "info",
    Advanced: "primary",
    Expert: "success"
};

const errorMessage = (error, fallback) =>
    error.response?.data?.message || fallback;

const Skills = () => {

    const backendLink = useSelector((state) => state.prod.link);
    const api = `${backendLink}/api/v1/jobseeker`;

    const [skills, setSkills] = useState([]);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);

    const [skillForm, setSkillForm] = useState(emptySkill);
    const [editingSkillId, setEditingSkillId] = useState(null);
    const [savingSkill, setSavingSkill] = useState(false);

    const [projectForm, setProjectForm] = useState(emptyProject);
    const [editingProjectId, setEditingProjectId] = useState(null);
    const [savingProject, setSavingProject] = useState(false);

    // Bumping this number re-loads the portfolio from the database.
    const [reloadKey, setReloadKey] = useState(0);
    const loadPortfolio = () => setReloadKey((key) => key + 1);

    // Load everything from the database (so it survives a page refresh).
    useEffect(() => {
        const fetchPortfolio = async () => {
            try {
                const [skillRes, projectRes] = await Promise.all([
                    axios.get(`${api}/skills`, { withCredentials: true }),
                    axios.get(`${api}/projects`, { withCredentials: true })
                ]);
                setSkills(skillRes.data.skills);
                setProjects(projectRes.data.projects);
            } catch (error) {
                toast.error(errorMessage(error, "Could not load your portfolio"));
            } finally {
                setLoading(false);
            }
        };

        fetchPortfolio();
    }, [api, reloadKey]);

    // ------------------------------------------------------------- skills ----

    const resetSkillForm = () => {
        setSkillForm(emptySkill);
        setEditingSkillId(null);
    };

    const submitSkill = async (e) => {
        e.preventDefault();

        if (!skillForm.name.trim()) {
            toast.error("Please enter a skill name");
            return;
        }

        setSavingSkill(true);
        try {
            const response = editingSkillId
                ? await axios.put(`${api}/skills/${editingSkillId}`, skillForm, { withCredentials: true })
                : await axios.post(`${api}/skills`, skillForm, { withCredentials: true });

            toast.success(response.data.message);
            resetSkillForm();
            loadPortfolio();
        } catch (error) {
            toast.error(errorMessage(error, "Could not save the skill"));
        } finally {
            setSavingSkill(false);
        }
    };

    const startEditSkill = (skill) => {
        setEditingSkillId(skill._id);
        setSkillForm({ name: skill.name, level: skill.level });
        document.getElementById("skill-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    const removeSkill = async (skill) => {
        if (!window.confirm(`Delete the skill "${skill.name}"?`)) return;

        try {
            const response = await axios.delete(`${api}/skills/${skill._id}`, { withCredentials: true });
            toast.success(response.data.message);
            if (editingSkillId === skill._id) resetSkillForm();
            loadPortfolio();
        } catch (error) {
            toast.error(errorMessage(error, "Could not delete the skill"));
        }
    };

    // ----------------------------------------------------------- projects ----

    const resetProjectForm = () => {
        setProjectForm(emptyProject);
        setEditingProjectId(null);
    };

    const submitProject = async (e) => {
        e.preventDefault();

        const { title, description, technologies } = projectForm;
        if (!title.trim() || !description.trim() || !technologies.trim()) {
            toast.error("Title, description and technologies are required");
            return;
        }

        setSavingProject(true);
        try {
            const response = editingProjectId
                ? await axios.put(`${api}/projects/${editingProjectId}`, projectForm, { withCredentials: true })
                : await axios.post(`${api}/projects`, projectForm, { withCredentials: true });

            toast.success(response.data.message);
            resetProjectForm();
            loadPortfolio();
        } catch (error) {
            toast.error(errorMessage(error, "Could not save the project"));
        } finally {
            setSavingProject(false);
        }
    };

    const startEditProject = (project) => {
        setEditingProjectId(project._id);
        setProjectForm({
            title: project.title,
            description: project.description,
            technologies: project.technologies.join(", "),
            link: project.link || ""
        });
        document.getElementById("project-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    const removeProject = async (project) => {
        if (!window.confirm(`Delete the project "${project.title}"?`)) return;

        try {
            const response = await axios.delete(`${api}/projects/${project._id}`, { withCredentials: true });
            toast.success(response.data.message);
            if (editingProjectId === project._id) resetProjectForm();
            loadPortfolio();
        } catch (error) {
            toast.error(errorMessage(error, "Could not delete the project"));
        }
    };

    const buttonStyle = { backgroundColor: "#3368A0" };

    return (
        <div className="p-3">
            <div className="mb-4">
                <h3 className="fw-bold mb-1">My Skills & Projects</h3>
                <p className="text-muted mb-0">
                    Showcase your skills and completed projects to potential employers.
                </p>
            </div>

            {/* ------------------------------------------------ skill form */}
            <div className="border rounded-3 p-3 mb-4" id="skill-form">
                <h5 className="fw-semibold mb-3">
                    <MdSchool size={22} className="me-2" />
                    {editingSkillId ? "Edit Skill" : "Add New Skill"}
                </h5>

                <form onSubmit={submitSkill}>
                    <div className="row g-3 mb-3">
                        <div className="col-md-8">
                            <label className="form-label" htmlFor="skill-name">Skill Name</label>
                            <input
                                id="skill-name"
                                type="text"
                                className="form-control"
                                placeholder="e.g. React, PHP, UI Design"
                                maxLength={60}
                                value={skillForm.name}
                                onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
                            />
                        </div>

                        <div className="col-md-4">
                            <label className="form-label" htmlFor="skill-level">Level</label>
                            <select
                                id="skill-level"
                                className="form-select"
                                value={skillForm.level}
                                onChange={(e) => setSkillForm({ ...skillForm, level: e.target.value })}
                            >
                                {LEVELS.map((level) => (
                                    <option key={level} value={level}>{level}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="d-flex gap-2">
                        <button
                            type="submit"
                            className="btn text-white"
                            style={buttonStyle}
                            disabled={savingSkill}
                        >
                            {savingSkill ? "Saving..." : editingSkillId ? "Update Skill" : "Add Skill"}
                        </button>

                        {editingSkillId && (
                            <button type="button" className="btn btn-outline-secondary" onClick={resetSkillForm}>
                                Cancel
                            </button>
                        )}
                    </div>
                </form>
            </div>

            {/* --------------------------------------------- project form */}
            <div className="border rounded-3 p-3 mb-4" id="project-form">
                <h5 className="fw-semibold mb-3">
                    <MdCode size={22} className="me-2" />
                    {editingProjectId ? "Edit Project" : "Add New Project"}
                </h5>

                <form onSubmit={submitProject}>
                    <div className="mb-3">
                        <label className="form-label" htmlFor="project-title">Project Title</label>
                        <input
                            id="project-title"
                            type="text"
                            className="form-control"
                            placeholder="e.g. Job Application System"
                            maxLength={120}
                            value={projectForm.title}
                            onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
                        />
                    </div>

                    <div className="mb-3">
                        <label className="form-label" htmlFor="project-description">Project Description</label>
                        <textarea
                            id="project-description"
                            className="form-control"
                            rows="3"
                            placeholder="Describe your project..."
                            maxLength={2000}
                            value={projectForm.description}
                            onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
                        ></textarea>
                    </div>

                    <div className="mb-3">
                        <label className="form-label" htmlFor="project-tech">Technologies Used</label>
                        <input
                            id="project-tech"
                            type="text"
                            className="form-control"
                            placeholder="e.g. React, Node.js, MongoDB"
                            value={projectForm.technologies}
                            onChange={(e) => setProjectForm({ ...projectForm, technologies: e.target.value })}
                        />
                        <div className="form-text">Separate technologies with commas.</div>
                    </div>

                    <div className="mb-3">
                        <label className="form-label" htmlFor="project-link">Project Link (Optional)</label>
                        <input
                            id="project-link"
                            type="url"
                            className="form-control"
                            placeholder="https://github.com/username/project"
                            value={projectForm.link}
                            onChange={(e) => setProjectForm({ ...projectForm, link: e.target.value })}
                        />
                    </div>

                    <div className="d-flex gap-2">
                        <button
                            type="submit"
                            className="btn text-white"
                            style={buttonStyle}
                            disabled={savingProject}
                        >
                            {savingProject ? "Saving..." : editingProjectId ? "Update Project" : "Add Project"}
                        </button>

                        {editingProjectId && (
                            <button type="button" className="btn btn-outline-secondary" onClick={resetProjectForm}>
                                Cancel
                            </button>
                        )}
                    </div>
                </form>
            </div>

            {/* ------------------------------------------------ my skills */}
            <div className="mb-4">
                <h5 className="fw-semibold mb-3">My Skills ({skills.length})</h5>

                <div className="border rounded-3 p-3">
                    {loading ? (
                        <div className="spinner-border spinner-border-sm text-primary" role="status" />
                    ) : skills.length === 0 ? (
                        <p className="text-muted mb-0">
                            Your acquired skills will appear here.
                        </p>
                    ) : (
                        <ul className="list-group list-group-flush">
                            {skills.map((skill) => (
                                <li
                                    key={skill._id}
                                    className="list-group-item d-flex justify-content-between align-items-center px-0"
                                >
                                    <div>
                                        <span className="fw-semibold me-2">{skill.name}</span>
                                        <span className={`badge bg-${levelColor[skill.level] || "secondary"}`}>
                                            {skill.level}
                                        </span>
                                    </div>

                                    <div className="d-flex gap-2">
                                        <button
                                            className="btn btn-sm btn-outline-primary"
                                            onClick={() => startEditSkill(skill)}
                                            aria-label={`Edit ${skill.name}`}
                                        >
                                            <MdEdit /> Edit
                                        </button>
                                        <button
                                            className="btn btn-sm btn-outline-danger"
                                            onClick={() => removeSkill(skill)}
                                            aria-label={`Delete ${skill.name}`}
                                        >
                                            <MdDelete /> Delete
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>

            {/* ---------------------------------------------- my projects */}
            <div>
                <h5 className="fw-semibold mb-3">My Projects ({projects.length})</h5>

                {loading ? (
                    <div className="border rounded-3 p-3">
                        <div className="spinner-border spinner-border-sm text-primary" role="status" />
                    </div>
                ) : projects.length === 0 ? (
                    <div className="border rounded-3 p-3">
                        <p className="text-muted mb-0">
                            Your completed projects will appear here.
                        </p>
                    </div>
                ) : (
                    <div className="row g-3">
                        {projects.map((project) => (
                            <div className="col-lg-6" key={project._id}>
                                <div className="border rounded-3 p-3 h-100 d-flex flex-column">
                                    <h6 className="fw-bold mb-2">{project.title}</h6>

                                    <p className="text-muted small mb-2" style={{ whiteSpace: "pre-wrap" }}>
                                        {project.description}
                                    </p>

                                    <div className="mb-2">
                                        {project.technologies.map((tech) => (
                                            <span key={tech} className="badge bg-light text-dark border me-1 mb-1">
                                                {tech}
                                            </span>
                                        ))}
                                    </div>

                                    {project.link && (
                                        <a
                                            href={project.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="small mb-2 text-break"
                                        >
                                            {project.link}
                                        </a>
                                    )}

                                    <div className="d-flex gap-2 mt-auto pt-2">
                                        <button
                                            className="btn btn-sm btn-outline-primary"
                                            onClick={() => startEditProject(project)}
                                            aria-label={`Edit ${project.title}`}
                                        >
                                            <MdEdit /> Edit
                                        </button>
                                        <button
                                            className="btn btn-sm btn-outline-danger"
                                            onClick={() => removeProject(project)}
                                            aria-label={`Delete ${project.title}`}
                                        >
                                            <MdDelete /> Delete
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Skills;
