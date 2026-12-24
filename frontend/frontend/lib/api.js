"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export const API = "/api";

const headers = () => ({
  "Content-Type": "application/json",
  "x-admin": (typeof localStorage !== "undefined" && localStorage.getItem("adminToken")) || "",
});

const send = async (method, path, body) => {
  const r = await fetch(API + path, { method, headers: headers(), body: body === undefined ? undefined : JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Request failed");
  return d;
};

export const post = (path, body = {}) => send("POST", path, body);
export const remove = (path) => send("DELETE", path);

export function useCollection(type) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("loading");
  const saved = useRef([]);
  const timers = useRef({});

  useEffect(() => {
    saved.current = [];
    setRows([]);
    setStatus("loading");
    let live = true;
    fetch(`${API}/${type}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!live) return;
        saved.current = d;
        setRows(d);
        setStatus("ready");
      })
      .catch(() => live && setStatus("error"));
    return () => { live = false; };
  }, [type]);

  const update = (next) => {
    setRows(next);
    const old = new Map(saved.current.map((r) => [r.id, JSON.stringify(r)]));
    next.forEach((r) => {
      if (old.get(r.id) === JSON.stringify(r)) return;
      clearTimeout(timers.current[r.id]);
      timers.current[r.id] = setTimeout(() => send("PUT", `/${type}/${r.id}`, r).catch(() => setStatus("error")), 400);
    });
    saved.current.forEach((r) => {
      if (next.some((n) => n.id === r.id)) return;
      clearTimeout(timers.current[r.id]);
      send("DELETE", `/${type}/${r.id}`).catch(() => setStatus("error"));
    });
    saved.current = next;
  };

  return [rows, update, status];
}

export function useFeed(type, ms = 2500) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("loading");
  const load = useCallback(() => fetch(`${API}/${type}`)
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((d) => { setRows(d); setStatus("ready"); })
    .catch(() => setStatus("error")), [type]);
  useEffect(() => {
    load();
    const t = setInterval(load, ms);
    return () => clearInterval(t);
  }, [load, ms]);
  return [rows, load, status];
}
