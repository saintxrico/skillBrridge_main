import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
    {
        // The job seeker who owns this project. Every query filters on this field.
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 120
        },
        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: 2000
        },
        technologies: {
            type: [String],
            default: []
        },
        link: {
            type: String,
            trim: true,
            default: ""
        }
    },
    { timestamps: true }
);

const Project = mongoose.model("Project", projectSchema);

export default Project;
