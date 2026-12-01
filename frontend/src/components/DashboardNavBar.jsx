import { FaArrowRightToBracket } from "react-icons/fa6";
import { useSelector, useDispatch } from "react-redux";
import axios from "axios";
import toast from "react-hot-toast";
import { authActions } from "../store/auth.js";
import { Link, useNavigate } from "react-router-dom";




const DashboardNavBar = () => {

    const backendLink = useSelector((state)=>state.prod.link);
    const dispatch = useDispatch();
    const userData = useSelector((state)=>state.auth.user);
    const redirect = useNavigate();
    //console.log(userData);

    //logout the user
    const logoutUser = async()=>{
        try
        {
            const response = await axios.post(`${backendLink}/api/v1/auth/logout`, {}, {
                withCredentials: true
            });

            // clear user + isLoggedIn, then leave the dashboard.
            // replace:true removes the dashboard from history so Back can't return to it
            dispatch(authActions.logout());
            redirect("/login", { replace: true });
            toast.success(response.data.message);
        }
        catch(error){
            toast.error(error.response?.data?.message || "Logout failed");
        }
    }


    return ( 
        <div>
            <nav className="d-flex justify-content-between">
                <div className="text-light">
                    <h5>
                       Welcome { userData?.fullname }  {/* we will replace this with username */}
                    </h5>
                    <p>
                        Your email : { userData?.email }
                    </p>
                    <p>Your Phone { userData?.phone }</p>
                    <Link className="btn btn-primary" to="/">
                        Home
                    </Link>
                </div>
                <div>
                    <button 
                    onClick={logoutUser}
                    className="btn"
                    style={{
                        backgroundColor: "#E8E085"
                    }}
                    >
                        Logout <span className="ms-3"> <FaArrowRightToBracket /> </span>
                    </button>
                </div>
            </nav>
        </div>
     );
}
 
export default DashboardNavBar;