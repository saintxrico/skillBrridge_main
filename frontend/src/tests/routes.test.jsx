// Verifies the route guards by rendering the real <App /> at different URLs
// while pretending to be logged out / each kind of user.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import axios from "axios";
import authReducer from "../../store/auth.js";
import prodReducer from "../../store/prodRoute.js";
import App from "../App.jsx";

vi.mock("axios");

const mockSession = (user) => {
    axios.get.mockImplementation((url) => {
        if (url.includes("/auth/user-details")) {
            return user
                ? Promise.resolve({ data: { success: true, user } })
                : Promise.reject({ response: { status: 401, data: { message: "no" } } });
        }
        return Promise.resolve({ data: { jobs: [], skills: [], projects: [], payments: [] } });
    });
};

const visit = async (path) => {
    const store = configureStore({ reducer: { auth: authReducer, prod: prodReducer } });
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[path]}><App /></MemoryRouter>
        </Provider>
    );
    // let the auth check finish
    await screen.findByRole("navigation", {}, { timeout: 3000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 50));
};

const u = (role) => ({ _id: "1", fullname: "Test " + role, email: "t@t.t", phone: "0", role });

beforeEach(() => cleanup());

describe("anonymous visitor", () => {
    for (const path of ["/admin", "/admin/payments", "/employer", "/employer/post-job", "/job-seeker", "/job-seeker/skills"]) {
        it(`${path} -> login page`, async () => {
            mockSession(null);
            await visit(path);
            expect(await screen.findByText("Welcome Back!")).toBeTruthy();
        });
    }
});

describe("wrong role -> 403 page", () => {
    const cases = [
        ["jobseeker", "/admin"], ["jobseeker", "/employer"],
        ["employer", "/job-seeker/skills"], ["employer", "/admin"],
        ["admin", "/job-seeker/skills"], ["admin", "/employer/jobs"],
    ];
    for (const [role, path] of cases) {
        it(`${role} opening ${path}`, async () => {
            mockSession(u(role));
            await visit(path);
            expect(await screen.findByText("Unauthorized")).toBeTruthy();
        });
    }
});

describe("correct role gets in", () => {
    it("job seeker -> skills page", async () => {
        mockSession(u("jobseeker"));
        await visit("/job-seeker/skills");
        expect(await screen.findByText("My Skills & Projects")).toBeTruthy();
    });
    it("employer -> dashboard", async () => {
        mockSession(u("employer"));
        await visit("/employer");
        expect((await screen.findAllByText("Employer Dashboard")).length).toBeGreaterThan(0);
    });
    it("admin -> dashboard", async () => {
        mockSession(u("admin"));
        await visit("/admin");
        expect((await screen.findAllByText("Admin Dashboard")).length).toBeGreaterThan(0);
    });
});

describe("logged-in users are kept off login / signup", () => {
    const cases = [["jobseeker", "/login", "My Dashboard"], ["employer", "/signup", "Employer Dashboard"], ["admin", "/job-seekers", "Admin Dashboard"], ["jobseeker", "/employers", "My Dashboard"]];
    for (const [role, path, text] of cases) {
        it(`${role} opening ${path}`, async () => {
            mockSession(u(role));
            await visit(path);
            expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
        });
    }
});

it("unknown URL shows 404", async () => {
    mockSession(null);
    await visit("/whatever");
    expect(await screen.findByText("Page not found")).toBeTruthy();
});
