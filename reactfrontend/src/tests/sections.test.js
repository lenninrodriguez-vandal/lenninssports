import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import Dashboard from "../sections/Dashboard";
import Results from "../sections/Results";
import UpcomingGames from "../sections/UpcomingGames";
import LiveGames from "../sections/LiveGames";
import FavoriteTeams from "../sections/FavoriteTeams";
import ResultsDetails from "../sections/ResultsDetails";
import TeamDetails from "../sections/TeamDetails";
import TeamSelection from "../sections/teamSelection/TeamSelection";
import { AuthProvider } from "../context/AuthContext";
import { FavoriteTeamsProvider } from "../context/favoritesContext";

const originalFetch = global.fetch;
const originalScrollTo = window.scrollTo;

const jsonResponse = (data) => ({
  ok: true,
  status: 200,
  json: async () => data,
});

const LocationText = () => {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
};

const GameDetailsRoute = () => {
  const { gameId } = useParams();
  return <p>Selected game: {gameId}</p>;
};

const TeamDetailsRoute = () => {
  const { teamId } = useParams();
  return <p>Selected team: {teamId}</p>;
};

beforeEach(() => {
  window.scrollTo = jest.fn();
  document.cookie = `auth_expiry=${Math.floor(Date.now() / 1000) + 600}; path=/`;
  global.fetch = jest.fn(async () => jsonResponse({}));
});

afterEach(() => {
  window.scrollTo = originalScrollTo;
  document.cookie = "auth_expiry=; Max-Age=0; path=/";

  if (originalFetch) {
    global.fetch = originalFetch;
  } else {
    delete global.fetch;
  }
});

const earlierGame = {
  idEvent: "1",
  strTimestamp: "2025-01-01 10:00:00",
  strHomeTeam: "Ravens",
  strAwayTeam: "Bears",
  strHomeTeamBadge: "/ravens.png",
  strAwayTeamBadge: "/bears.png",
  intHomeScore: "21",
  intAwayScore: "14",
};

const laterGame = {
  ...earlierGame,
  idEvent: "2",
  strTimestamp: "2025-02-01 10:00:00",
  strHomeTeam: "Lions",
  strAwayTeam: "Bengals",
};

test("renders results newest first and navigates to a selected game", () => {
  sessionStorage.clear();
  window.scrollY = 125;

  render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<Results games={[earlierGame, laterGame]} />} />
        <Route path="/results/:gameId" element={<GameDetailsRoute />} />
      </Routes>
      <LocationText />
    </MemoryRouter>
  );

  const gameCards = document.querySelectorAll(".results-card");
  expect(gameCards[0]).toHaveTextContent("Lions");
  expect(gameCards[1]).toHaveTextContent("Ravens");

  fireEvent.click(screen.getByText("Ravens 21 - 14 Bears"));

  expect(screen.getByText("Selected game: 1")).toBeInTheDocument();
  expect(sessionStorage.getItem("scrollPosition")).toBe("125");
});

test("shows the empty results state", () => {
  render(<MemoryRouter><Results games={[]} /></MemoryRouter>);

  expect(screen.getByText("No past results.")).toBeInTheDocument();
});

test("renders upcoming games in date order and shows the empty state", () => {
  const { rerender } = render(
    <UpcomingGames upcomingGames={[laterGame, earlierGame]} />
  );

  const cards = document.querySelectorAll(".game-card");
  expect(cards[0]).toHaveTextContent("Ravens");
  expect(cards[1]).toHaveTextContent("Lions");

  rerender(<UpcomingGames upcomingGames={[]} />);
  expect(screen.getByText("No upcoming games at the moment.")).toBeInTheDocument();
});

test("renders live game status and invokes refresh", async () => {
  const refreshLiveGames = jest.fn().mockResolvedValue(undefined);
  const game = {
    ...earlierGame,
    strSport: "Soccer",
    strProgress: "35",
    strStatus: "1H",
  };

  render(
    <LiveGames
      games={[game]}
      refreshLiveGames={refreshLiveGames}
      lastRefreshed="12:00 PM"
      isRefreshing={false}
    />
  );

  expect(screen.getByText("1H - 35'")).toBeInTheDocument();
  expect(screen.getByText("Last refreshed: 12:00 PM")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(refreshLiveGames).toHaveBeenCalledTimes(1));
});

test("shows the empty live-games state and disables refresh while refreshing", () => {
  render(
    <LiveGames
      games={[]}
      refreshLiveGames={jest.fn()}
      lastRefreshed="12:00 PM"
      isRefreshing
    />
  );

  expect(screen.getByText("No Live Games at the moment.")).toBeInTheDocument();
  expect(screen.getByRole("button")).toBeDisabled();
  expect(screen.getByText("Refreshing...")).toBeInTheDocument();
});

test("renders favorite teams alphabetically and navigates to team details", async () => {
  const teamA = {
    idTeam: "1",
    strTeam: "Aces",
    strBadge: "/aces.png",
    strSport: "Basketball",
    strCountry: "United States",
    strLocation: "Las Vegas",
    strColour1: "#ffffff",
  };
  const teamB = {
    ...teamA,
    idTeam: "2",
    strTeam: "Bears",
  };

  global.fetch = jest.fn(async () =>
    jsonResponse({ favorite_team_ids: [], first_name: "Sam" })
  );

  render(
    <FavoriteTeamsProvider>
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<FavoriteTeams teams={[teamB, teamA]} />} />
          <Route path="/team/:teamId" element={<TeamDetailsRoute />} />
        </Routes>
      </MemoryRouter>
    </FavoriteTeamsProvider>
  );

  const teamCards = document.querySelectorAll(".team-card");
  expect(teamCards[0]).toHaveTextContent("Aces");
  expect(teamCards[1]).toHaveTextContent("Bears");
  expect(
    await screen.findByRole("heading", { name: "Sam's Teams" })
  ).toBeInTheDocument();

  fireEvent.click(screen.getByText("Aces"));
  expect(screen.getByText("Selected team: 1")).toBeInTheDocument();
});

test("shows the favorite teams empty state", async () => {
  render(
    <FavoriteTeamsProvider>
      <MemoryRouter>
        <FavoriteTeams teams={[]} />
      </MemoryRouter>
    </FavoriteTeamsProvider>
  );

  expect(await screen.findByText("No favorite teams.")).toBeInTheDocument();
});

test("renders result details for the routed game", () => {
  render(
    <MemoryRouter
      initialEntries={[
        { pathname: "/results/42", state: { event: "Ravens vs Bears" } },
      ]}
    >
      <Routes>
        <Route path="/results/:gameId" element={<ResultsDetails />} />
      </Routes>
    </MemoryRouter>
  );

  expect(
    screen.getByRole("heading", {
      name: "Results Details for Ravens vs Bears: 42",
    })
  ).toBeInTheDocument();
  expect(screen.getByText("Results Details page under construction!")).toBeInTheDocument();
});

test("renders team details and empty data states", async () => {
  const teamDetails = {
    idTeam: "133604",
    strTeam: "Seattle Kraken",
    strLogo: "/kraken.png",
    strStadium: "Climate Pledge Arena",
    strLocation: "Seattle",
    intFormedYear: "2021",
    strSport: "Ice Hockey",
    strLeague: "NHL",
    strRSS: "",
    strDescriptionEN: "",
  };

  render(
    <MemoryRouter
      initialEntries={[
        { pathname: "/team/133604", state: { teamDetails } },
      ]}
    >
      <Routes>
        <Route path="/team/:teamId" element={<TeamDetails />} />
      </Routes>
    </MemoryRouter>
  );

  expect(screen.getByRole("heading", { name: "Seattle Kraken" })).toBeInTheDocument();
  expect(screen.getByText("Climate Pledge Arena")).toBeInTheDocument();
  expect(await screen.findByText("No description available.")).toBeInTheDocument();
  expect(await screen.findByText("No upcoming games.")).toBeInTheDocument();
  expect(await screen.findByText("No past results available.")).toBeInTheDocument();
  expect(screen.getByText("No coach available.")).toBeInTheDocument();
  expect(screen.getByText("No players available.")).toBeInTheDocument();
  expect(await screen.findByText("No articles found.")).toBeInTheDocument();
});

test("redirects to not-found when team details were not passed in route state", async () => {
  render(
    <MemoryRouter initialEntries={["/team/133604"]}>
      <Routes>
        <Route path="/team/:teamId" element={<TeamDetails />} />
        <Route path="/not-found" element={<p>Not found route</p>} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() =>
    expect(screen.getByText("Not found route")).toBeInTheDocument()
  );
});

test("renders team selection controls and loads available filters", async () => {
  global.fetch = jest.fn(async (url) => {
    if (url.endsWith("/sports")) {
      return jsonResponse({ sports: ["Basketball"] });
    }
    if (url.endsWith("/countries")) {
      return jsonResponse({
        countries: [{ name_en: "United States" }, { name_en: "Canada" }],
      });
    }
    if (url.endsWith("/me/")) {
      return jsonResponse({ favorite_team_ids: [] });
    }
    return jsonResponse({});
  });

  render(
    <AuthProvider>
      <FavoriteTeamsProvider>
        <MemoryRouter>
          <TeamSelection />
        </MemoryRouter>
      </FavoriteTeamsProvider>
    </AuthProvider>
  );

  expect(
    screen.getByRole("heading", { name: "Select Your Favorite Teams" })
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add Team" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    `${process.env.REACT_APP_BACKEND_URL}/sports`,
    expect.any(Object)
  ));
});

test("renders the dashboard sections after its initial data load", async () => {
  global.fetch = jest.fn(async () =>
    jsonResponse({
      favorite_team_ids: [],
      username: "sam",
      first_name: "Sam",
      last_name: "Rivera",
      email: "sam@example.com",
    })
  );

  render(
    <AuthProvider>
      <FavoriteTeamsProvider>
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      </FavoriteTeamsProvider>
    </AuthProvider>
  );

  expect(await screen.findByRole("heading", { name: "Live Games" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Sam's Teams" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Upcoming Games" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Results" })).toBeInTheDocument();
});
