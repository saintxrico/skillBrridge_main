import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import axios from "axios";

// Published (paid-for, still open) jobs from the backend. Same shape as useFetch.
const usePublicJobs = () => {
    const backendLink = useSelector((state) => state.prod.link);

    const [allData, setAllData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;

        axios
            .get(`${backendLink}/api/v1/public/jobs`)
            .then((response) => {
                if (cancelled) return;
                setAllData(response.data.jobs || []);
                setError(null);
            })
            .catch((err) => {
                if (cancelled) return;
                setError(err.response?.data?.message || "Cannot fetch jobs right now");
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [backendLink]);

    return { allData, loading, error };
};

export default usePublicJobs;
