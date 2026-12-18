import { createSlice } from "@reduxjs/toolkit";

const prodSlice = createSlice({
    name: "prod",
    initialState: {
        link: import.meta.env.VITE_API_URL || "http://localhost:4002"
    }
});

export default prodSlice.reducer;
