import jwt from "jsonwebtoken";
import User from "../models/user.model.js";

export const authMiddleware = {
    verifyToken: async (req, res, next) => {
        const token = req.cookies.skillBridge;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "You have to be logged in"
            });
        }
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET); 

            //fetch user details as per the id in the decode token
            const user = await User.findById(decoded.id);

            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: "User no longer exists"
                });
            }

            //make user details available to all other contrllers
            req.user = user;
            next();
        }
        catch (error) {
            // expired / tampered token is an auth problem (401), not a server error
            return res.status(401).json({
                success: false,
                message: "Session expired, please log in again"
            });
        }
    },
    authorizeRole: (role) => {
        return (req, res, next) => {
            if (req.user.role !== role) {
                return res.status(403).json({
                    success: false,
                    message: "Unauthorised Operation"
                });
            }
            next();
        }
    }
}