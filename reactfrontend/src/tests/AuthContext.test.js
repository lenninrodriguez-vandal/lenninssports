import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "../context/AuthContext";

const AuthState = () => {
  const { isAuthenticated, checkAuthStatus } = useAuth();

  return (
    <>
      <output data-testid="auth-state">{String(isAuthenticated)}</output>
      <button onClick={checkAuthStatus}>Check authentication</button>
    </>
  );
};

const setAuthExpiry = (secondsFromNow) => {
  const expiry = Math.floor(Date.now() / 1000) + secondsFromNow;
  document.cookie = `auth_expiry=${expiry}; path=/`;
};

const renderAuthProvider = () =>
  render(
    <AuthProvider>
      <AuthState />
    </AuthProvider>
  );

const originalFetch = global.fetch;

beforeEach(() => {
  jest.useFakeTimers();
  document.cookie = "auth_expiry=; Max-Age=0; path=/";
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  document.cookie = "auth_expiry=; Max-Age=0; path=/";

  if (originalFetch) {
    global.fetch = originalFetch;
  } else {
    delete global.fetch;
  }
});

test("marks a session unauthenticated when its expiry cookie is missing", () => {
  renderAuthProvider();

  expect(screen.getByTestId("auth-state")).toHaveTextContent("false");
});

test("marks a valid session authenticated without showing the expiry modal", () => {
  setAuthExpiry(600);

  renderAuthProvider();

  expect(screen.getByTestId("auth-state")).toHaveTextContent("true");
  expect(screen.queryByText("Session Expiring Soon")).not.toBeInTheDocument();
});

test("refreshes an expiring session and closes the warning modal", async () => {
  setAuthExpiry(60);
  global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200 });

  renderAuthProvider();
  expect(screen.getByText("Session Expiring Soon")).toBeInTheDocument();

  setAuthExpiry(600);
  fireEvent.click(screen.getByRole("button", { name: "Stay Logged In" }));

  await waitFor(() => {
    expect(global.fetch).toHaveBeenCalledWith(
      `${process.env.REACT_APP_BACKEND_URL}/token/refresh/`,
      {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      }
    );
    expect(screen.queryByText("Session Expiring Soon")).not.toBeInTheDocument();
  });

  expect(screen.getByTestId("auth-state")).toHaveTextContent("true");
});

test("logs out an expiring session and closes the warning modal", async () => {
  setAuthExpiry(60);
  global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200 });

  renderAuthProvider();
  fireEvent.click(screen.getByRole("button", { name: "Log Out" }));

  await act(async () => {
    await Promise.resolve();
  });

  expect(global.fetch).toHaveBeenCalledWith(
    `${process.env.REACT_APP_BACKEND_URL}/logout/`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    }
  );
  expect(screen.getByTestId("auth-state")).toHaveTextContent("false");
  expect(screen.queryByText("Session Expiring Soon")).not.toBeInTheDocument();
});
