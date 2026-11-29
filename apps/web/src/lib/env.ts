export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

/** MDRRMO's Messenger chat link. Falls back to Messenger's home until the page is set. */
export const MESSENGER_URL =
  import.meta.env.VITE_MESSENGER_URL ?? 'https://m.me/';
