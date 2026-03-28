const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";


async function request(path, options = {}) {
  const token = localStorage.getItem("token");

  const response = await fetch(`${BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  const raw = await response.text();
  const data = raw ? JSON.parse(raw) : null;

  if (!response.ok) {
    const error = new Error(data?.error || "Request failed");
    error.response = { data, status: response.status };
    throw error;
  }

  return { data, status: response.status };
}

const API = {
  get(path) {
    return request(path, { method: "GET" });
  },
  post(path, body) {
    return request(path, {
      method: "POST",
      body: JSON.stringify(body || {}),
    });
  },
};

export default API;
