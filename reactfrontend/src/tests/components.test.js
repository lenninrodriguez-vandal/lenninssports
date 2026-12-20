import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import MainPage from "../MainPage";
import NavBar from "../NavBar";
import Footer from "../Footer";
import NotFound from "../NotFound";
import SessionExpiredPopup from "../popups/SessionExpiredPopup";
import PrivateRoute from "../routing/PrivateRoute";
import { AuthProvider } from "../context/AuthContext";
import {
  FavoriteTeamsProvider,
  useFavoriteTeams,
} from "../context/favoritesContext";
import UserLogin from "../user/UserLogin";
import SignUp from "../user/SignUp";
import UserProfile from "../user/UserProfile";

const originalFetch = global.fetch;
const originalScrollTo = window.scrollTo;

const LocationText = () => {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
};

const jsonResponse = (data, options = {}) => ({
  ok: true,
  status: 200,
  json: async () => data,
  ...options,
});

beforeEach(() => {
  window.scrollTo = jest.fn();
  document.cookie = "auth_expiry=; Max-Age=0; path=/";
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

test("renders the footer attribution and current year", () => {
  render(<Footer />);

  expect(screen.getByText(/Lennin's Sports Dashboard/)).toHaveTextContent(
    String(new Date().getFullYear())
  );
  expect(screen.getByRole("link", { name: "The Sports DB" })).toHaveAttribute(
    "href",
    "https://www.thesportsdb.com/"
  );
});

test("shows the not-found page", () => {
  render(<NotFound />);

  expect(screen.getByRole("heading", { name: "404 - Page Not Found" })).toBeInTheDocument();
  expect(screen.getByAltText("Pokemon Franny")).toBeInTheDocument();
});

test("calls the supplied callback from the session-expired popup", () => {
  const onHandleOkay = jest.fn();
  render(<SessionExpiredPopup onHandleOkay={onHandleOkay} />);

  fireEvent.click(screen.getByRole("button", { name: "Okay" }));

  expect(onHandleOkay).toHaveBeenCalledTimes(1);
});

test("shows navigation controls only on private routes", () => {
  const { unmount } = render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/login"]}>
        <NavBar />
      </MemoryRouter>
    </AuthProvider>
  );
  expect(screen.queryByRole("button", { name: "Logout" })).not.toBeInTheDocument();

  unmount();
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/team/1"]}>
        <NavBar />
      </MemoryRouter>
    </AuthProvider>
  );
  expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
});

test("renders private route content only when authenticated", () => {
  document.cookie = `auth_expiry=${Math.floor(Date.now() / 1000) + 600}; path=/`;
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/private"]}>
        <Routes>
          <Route element={<PrivateRoute />}>
            <Route path="/private" element={<p>Private content</p>} />
          </Route>
          <Route path="/login" element={<p>Login page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
  expect(screen.getByText("Private content")).toBeInTheDocument();
});

test("redirects unauthenticated users from a private route to login", async () => {
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/private"]}>
        <Routes>
          <Route element={<PrivateRoute />}>
            <Route path="/private" element={<p>Private content</p>} />
          </Route>
          <Route path="/login" element={<p>Login page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );

  await waitFor(() => expect(screen.getByText("Login page")).toBeInTheDocument());
  expect(screen.queryByText("Private content")).not.toBeInTheDocument();
});

test("loads favorite-team and user details into the context", async () => {
  global.fetch = jest.fn(async () =>
    jsonResponse({
      favorite_team_ids: ["133604"],
      username: "sam",
      first_name: "Sam",
      last_name: "Rivera",
      email: "sam@example.com",
    })
  );

  const ContextValues = () => {
    const { favoriteTeams, firstName, userEmail } = useFavoriteTeams();
    return (
      <p>
        {favoriteTeams.join(",")} {firstName} {userEmail}
      </p>
    );
  };

  render(
    <FavoriteTeamsProvider>
      <ContextValues />
    </FavoriteTeamsProvider>
  );

  expect(
    await screen.findByText("133604 Sam sam@example.com")
  ).toBeInTheDocument();
});

test("submits valid login credentials and navigates to the dashboard", async () => {
  global.fetch = jest.fn(async () => jsonResponse({}));

  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<UserLogin />} />
          <Route path="/dashboard" element={<p>Dashboard page</p>} />
        </Routes>
        <LocationText />
      </MemoryRouter>
    </AuthProvider>
  );

  fireEvent.change(screen.getByPlaceholderText("Username"), {
    target: { value: "sam" },
  });
  fireEvent.change(screen.getByPlaceholderText("Password"), {
    target: { value: "secret" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Login" }));

  await waitFor(() => expect(screen.getByText("Dashboard page")).toBeInTheDocument());
  expect(global.fetch).toHaveBeenCalledWith(
    `${process.env.REACT_APP_BACKEND_URL}/token/`,
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ username: "sam", password: "secret" }),
    })
  );
});

test("shows a login error when credentials are rejected", async () => {
  global.fetch = jest.fn(async () => jsonResponse({}, { ok: false, status: 401 }));

  render(
    <AuthProvider>
      <MemoryRouter>
        <UserLogin />
      </MemoryRouter>
    </AuthProvider>
  );

  fireEvent.change(screen.getByPlaceholderText("Username"), {
    target: { value: "sam" },
  });
  fireEvent.change(screen.getByPlaceholderText("Password"), {
    target: { value: "wrong" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Login" }));

  expect(
    await screen.findByText("Invalid username or password.")
  ).toBeInTheDocument();
  expect(screen.getByPlaceholderText("Password")).toHaveValue("");
});

test("registers an account and navigates to login on success", async () => {
  render(
    <MemoryRouter initialEntries={["/signup"]}>
      <Routes>
        <Route path="/signup" element={<SignUp />} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>
  );

  const values = {
    "First Name": "Sam",
    "Last Name": "Rivera",
    Email: "sam@example.com",
    Username: "sam",
    Password: "secret",
  };
  Object.entries(values).forEach(([placeholder, value]) => {
    fireEvent.change(screen.getByPlaceholderText(placeholder), {
      target: { value },
    });
  });
  fireEvent.click(screen.getByRole("button", { name: "Register" }));

  await waitFor(() => expect(screen.getByText("Login page")).toBeInTheDocument());
  expect(global.fetch).toHaveBeenCalledWith(
    `${process.env.REACT_APP_BACKEND_URL}/register/`,
    expect.objectContaining({ method: "POST" })
  );
});

test("displays account details and opens the delete confirmation", async () => {
  const expiry = Math.floor(Date.now() / 1000) + 600;
  document.cookie = `auth_expiry=${expiry}; path=/`;
  global.fetch = jest.fn(async () =>
    jsonResponse({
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
          <UserProfile />
        </MemoryRouter>
      </FavoriteTeamsProvider>
    </AuthProvider>
  );

  expect(await screen.findByText("sam")).toBeInTheDocument();
  expect(screen.getByText("Username:")).toBeInTheDocument();
  expect(screen.getByText("First Name:")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "DELETE ACCOUNT" }));
  expect(
    screen.getByText("Are you sure you would like to delete your account?")
  ).toBeInTheDocument();
});

test("renders the main app login route", async () => {
  window.history.pushState({}, "", "/login");

  render(<MainPage />);

  expect(await screen.findByRole("heading", { name: "Lennin's Sports" })).toBeInTheDocument();
});
