import mongoose from "mongoose";

export const SKILL_LEVELS = ["Beginner", "Intermediate", "Advanced", "Expert"];

const skillSchema = new mongoose.Schema(
    {
        // The job seeker who owns this skill. Every query filters on this field.
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 60
        },
        // lower-case copy of `name`, used to stop a user adding "React" and "react"
        nameKey: {
            type: String,
            required: true
        },
        level: {
            type: String,
            enum: SKILL_LEVELS,
            default: "Intermediate"
        }
    },
    { timestamps: true }
);

// One skill name per user.
skillSchema.index({ user: 1, nameKey: 1 }, { unique: true });

const Skill = mongoose.model("Skill", skillSchema);

export default Skill;
