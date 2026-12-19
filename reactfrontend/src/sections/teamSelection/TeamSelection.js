import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Box from '@mui/material/Box';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import Select from '@mui/material/Select';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { MdCancel } from "react-icons/md";
import BounceLoader from "react-spinners/BounceLoader";
import PulseLoader from "react-spinners/PulseLoader";
import './TeamSelection.css';
import { useFavoriteTeams } from "../../context/favoritesContext";
import { useAuth } from "../../context/AuthContext";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL + '/'


const TeamSelection = () => {
    const { favoriteTeams, setFavoriteTeams } = useFavoriteTeams();
    const { checkAuthStatus, isAuthenticated } = useAuth();
    const [sports, setSports] = useState([]);
    const [countries, setCountries] = useState([]);
    const [leagues, setLeagues] = useState([]);
    const [teams, setTeams] = useState([]);
    const [teamDetails, setTeamDetails] = useState({});
    const [selectedSport, setSelectedSport] = useState("");
    const [selectedCountry, setSelectedCountry] = useState("");
    const [selectedLeague, setSelectedLeague] = useState("");
    const [selectedTeams, setSelectedTeams] = useState(favoriteTeams);
    const [selectedSingleTeam, setSelectedSingleTeam] = useState("");
    const [leaguesLoading, setLeaguesLoading] = useState(false);
    const [teamsLoading, setTeamsLoading] = useState(false);
    const [teamsError, setTeamsError] = useState("");

    const navigate = useNavigate();


    const fetchSports = useCallback(async () => {
        fetch(`${BACKEND_URL}sports`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include"
        })
        .then((res) => res.json())
        .then((data) => {
            setSports(data.sports);
        })
        .catch((err) => console.error("Error fetching sports:", err));
    }, []);

    const fetchCountries = useCallback(async () => {
        fetch(`${BACKEND_URL}countries`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include"
        })
        .then((res) => res.json())
            .then((data) => {
                const us = data.countries.find(c => c.name_en === "United States");
                const rest = data.countries
                .filter(c => c.name_en !== "United States")
                .sort((a, b) => a.name_en.localeCompare(b.name_en));

            
                setCountries(us ? [us, ...rest] : rest);
            })
            .catch((err) => console.error("Error fetching countries:", err));
    }, []);

    const fetchTeam = useCallback(async (teamId) => {
        try {
            const res = await fetch(`${BACKEND_URL}team_details?team_id=${teamId}`, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include"
            });
            const data = await res.json();
            return data.teams[0] || null;
        } catch (err) {
            console.error("Error fetching team:", err);
            return null;
        }
    }, []);

    const sportLogoUrl = (sport) => {
        return `https://www.thesportsdb.com/images/icons/sports/${sport.replace(" ", "").toLowerCase()}.png`
    };

    useEffect(() => {
        const fetchAllTeams = async () => {
            try {
                const teamPromises = favoriteTeams.map(team => fetchTeam(team));
                const teamResults = await Promise.all(teamPromises); // Fetch all in parallel
    
                // Convert results into an object with team IDs as keys
                const details = favoriteTeams.reduce((acc, team, index) => {
                    acc[team] = teamResults[index];
                    return acc;
                }, {});
    
                setTeamDetails(details); 
            } catch (error) {
                console.error("Error fetching team details:", error);
            }
        };
    
        if (favoriteTeams.length > 0) {
            fetchAllTeams();
        }
    }, [favoriteTeams, fetchTeam]); 
    

    useEffect(() => {
        checkAuthStatus();
        window.scrollTo(0, 0);
        fetchSports();
        fetchCountries();
    }, [checkAuthStatus, fetchSports, fetchCountries]);

    useEffect(() => {
        if (isAuthenticated === false) {
            navigate("/login");
        }
    }, [isAuthenticated, navigate]);

    const onSave = () => {
        fetch(`${BACKEND_URL}update_favorites/`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
            },
            credentials: 'include',
            body: JSON.stringify({ favorite_team_ids: selectedTeams}),
        })
        .then((res) => {
            if (res.status === 401){
                navigate('/login');
            }
            if (!res.ok) {
                throw new Error("Failed to update favorites");
            }
            return res.json();
        })
        .then((data) => {
            setFavoriteTeams(data.favorite_team_ids || []); // Update context with saved teams
        })
        .then(() => {
            setTimeout(() => {
                navigate("/dashboard")
            }, 300);
            // navigate("/dashboard")
        })
        .catch((err) => console.error("Error updating favorite teams:", err));
    };

    const handleRemoveTeam = (teamId) => {
        setSelectedTeams(prevTeams => prevTeams.filter(team => String(team) !== String(teamId)));
        setTeamDetails(prevDetails => {
            const newDetails = { ...prevDetails };
            delete newDetails[teamId];
            return newDetails;
        });
    };   

    const handleAddTeam = async () => {
        if (selectedTeams.length > 9) {
            window.alert("You have hit the max of 10 teams. Please remove a team to add more.");
            return;
        }
        if (selectedTeams.map(String).includes(String(selectedSingleTeam))) {
            window.alert("Team is already in your favorites!");
            return;
        }
        // Add team to selectedTeams
        const newSelectedTeams = [...selectedTeams, selectedSingleTeam];
        setSelectedTeams(newSelectedTeams);
    
        // Fetch details for the newly added team only if not already present
        if (!teamDetails[selectedSingleTeam]) {
            const detail = await fetchTeam(selectedSingleTeam);
            setTeamDetails(prevDetails => ({ ...prevDetails, [selectedSingleTeam]: detail }));
        }
    };

    const handleClearFilters = () => {
        setSelectedSport("");
    };
    
    
    const onCancel = () => {
        setSelectedTeams(favoriteTeams); // Reset selection to previously saved teams
        navigate("/dashboard"); // Redirect user back to the dashboard
    };

    useEffect(() => {
        setSelectedCountry("");
        setSelectedLeague("");
        setSelectedSingleTeam("");
    }, [selectedSport]);

    useEffect(() => {
        setLeaguesLoading(true);
        setSelectedLeague("");
        setSelectedSingleTeam("");
        if (selectedCountry) {
            fetch(`${BACKEND_URL}leagues_by_country?country=${selectedCountry}&sport=${selectedSport}`, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "include"
            })
            .then((res) => res.json())
            .then((data) => {
                setLeagues(data.countries || [])
                setLeaguesLoading(false);
            })
            .catch((err) => console.error("Error fetching leagues", err))
        } else {
            setLeagues([])
            setLeaguesLoading(false);
        }
    }, [selectedCountry, selectedSport]);

    useEffect(() => {
        setTeams([]);
        setTeamsError("");
        if (selectedLeague) {
            setTeamsLoading(true);
            fetch(`${BACKEND_URL}teams_by_league?league_id=${selectedLeague}`, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "include"
            })
            .then(async (res) => {
                const data = await res.json();
                if (!res.ok) {
                    throw new Error(data.error || "Failed to retrieve teams.");
                }
                setTeams(data.teams || []);
            })
            .catch((err) => {
                console.error("Error fetching teams:", err);
                setTeamsError("Unable to load teams. Please try again.");
            })
            .finally(() => setTeamsLoading(false));
        } else {
            setTeamsLoading(false);
        }
    }, [selectedLeague]);
    

    return (
        <div className="team-selection-container">
            <header className="team-selection-header">
                <h2>Select Your Favorite Teams</h2>
                <p>Choose the clubs you follow and build a dashboard tailored to your season.</p>
            </header>
            <section className="team-selection-panel">
            <div className="team-filter-grid">
                <FormControl fullWidth>
                    <InputLabel id="sport-label">Sport</InputLabel>
                    <Select
                        labelId="sport-label"
                        id="sport-select"
                        value={selectedSport}
                        label="Sport"
                        onChange={(e) => setSelectedSport(e.target.value)}
                    >
                        {sports.map((sport) => (
                            <MenuItem key={sport} value={sport}><img src={sportLogoUrl(sport)} alt={`${sport} logo`} style={{height: "20px", width:"20px", marginRight: "5px"}}/>{sport}</MenuItem>
                        ))}
                    </Select>
                </FormControl>
                <FormControl fullWidth>
                    <InputLabel id="country-label">Country</InputLabel>
                    <Select
                        labelId="country-label"
                        id="country-select"
                        value={selectedCountry}
                        label="Country"
                        onChange={(e) => setSelectedCountry(e.target.value)}
                    >
                        {countries.map((country, index) => (
                            <MenuItem
                            key={country.name_en}
                            value={country.name_en}
                            sx={index === 0 ? { borderBottom: "1px solid #ccc" } : {}}
                            >
                                {country.name_en}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
                <FormControl fullWidth>
                    <InputLabel id="league-label">League</InputLabel>
                    <Select
                        labelId="league-label"
                        id="league-select"
                        value={selectedLeague}
                        label="League"
                        onChange={(e) => setSelectedLeague(e.target.value)}
                    >
                        {leaguesLoading ? (
                            <MenuItem disabled>
                                <Box display="flex" alignItems="center">
                                    <PulseLoader size={10}/>
                                </Box>
                            </MenuItem>
                        ) : 
                        (leagues.map((league) => (
                            <MenuItem key={league.idLeague} value={league.idLeague}><img style={{height: "20px", width:"20px", marginRight: "5px"}}src={league.strBadge + "/preview"} alt={`${league.strLeague} Logo`}/>{league.strLeague}</MenuItem>
                        )))}
                    </Select>
                </FormControl>
                <FormControl fullWidth>
                    <InputLabel id="team-label">Team</InputLabel>
                    <Select
                        labelId="team-label"
                        id="team-select"
                        value={selectedSingleTeam}
                        label="Team"
                        onChange={(e) => setSelectedSingleTeam(e.target.value)}
                    >
                        {teamsLoading ? (
                            <MenuItem disabled>
                                <Box display="flex" alignItems="center">
                                    <PulseLoader size={10}/>
                                </Box>
                            </MenuItem>
                        ) : teamsError ? (
                            <MenuItem disabled>{teamsError}</MenuItem>
                        ) : 
                        (teams.map((team) => (
                            <MenuItem key={team.idTeam} value={team.idTeam}><img style={{height: "20px", width:"20px", marginRight: "5px"}} alt={`${team.strTeam} Logo`} src={team.strBadge + "/preview"}/>{team.strTeam}</MenuItem>
                        )))}
                    </Select>
                </FormControl>
            </div>
            <div className="team-selection-actions">
                <Stack direction="row" spacing={1}>
                    <Button 
                    variant="contained"
                    disabled={selectedSingleTeam !== "" ? false : true}
                    onClick={handleAddTeam}
                    >Add Team</Button>
                    <Button variant="outlined" onClick={handleClearFilters}>Clear Filters</Button>
                </Stack>
            </div>
            <div className="selected-teams-section">
            <div className="selected-teams-heading">
                <h3>Selected teams</h3>
                <span className="selected-teams-count">{selectedTeams.length} / 10 selected</span>
            </div>
            <div className="selected-teams-grid">
                {selectedTeams.map((team) => {
                    const team_details = teamDetails[team];
                    if (!team_details) return <BounceLoader/>;
                    return(
                        <div className="selected-team-div" key={team_details.idTeam}>
                            <img src={team_details.strBadge + '/preview'} alt={`${team_details.strTeam} Logo`} style={{height: "50px", width:"50px"}}/>
                            <span className="selected-team-name">{team_details.strTeam}</span>
                            <button className="remove-button"
                            aria-label={`Remove ${team_details.strTeam}`}
                            onClick={() => handleRemoveTeam(team_details.idTeam)}
                            >
                                <MdCancel/>
                            </button>
                        </div>
                    );
                })}
            </div>
            </div>
            <div className="team-selection-footer">
                <Stack direction="row" spacing={1}>
                    <Button 
                    variant="contained"
                    sx={{ backgroundColor: "#25a67a" }}
                    onClick={onSave}
                    >Save</Button>
                    <Button 
                    variant="outlined" 
                    sx={{color: "#ff9f9f", borderColor: "rgba(255,159,159,.28)","&:hover": {
                        borderColor: "#B71C1C", // Darker red on hover
                        backgroundColor: "rgba(211, 47, 47, 0.1)", // Light red background on hover

                    }}}
                    onClick={onCancel}
                    >Cancel Changes</Button>
                </Stack>
            </div>
            </section>
        </div>
    );
};

export default TeamSelection;
