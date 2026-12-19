import React from "react";


const SessionExpiredPopup = ({ onHandleOkay }) => {
    return (
        <div className="popup" role="dialog" aria-modal="true" aria-labelledby="session-expired-title">
            <div className="popup-content">
                <h3 id="session-expired-title">Session Expired</h3>
                <p>Your session expired. Please log back in!</p>
                <button onClick={onHandleOkay}>Okay</button>
            </div>
        </div>
    );
};

export default SessionExpiredPopup;