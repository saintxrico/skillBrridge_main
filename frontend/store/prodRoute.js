import { createSlice } from "@reduxjs/toolkit";
import config from "../config/config.js";

const mode = import.meta.env.MODE;

const prodSlice = createSlice({
    name: "prod",
    initialState: {
        link: import.meta.env.VITE_API_URL || config[mode].apiUrl
    }
});

export default prodSlice.reducer;
