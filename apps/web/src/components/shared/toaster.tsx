"use client";

import { Slide, ToastContainer } from "react-toastify";

/**
 * Where toasts appear (errors, confirmations). Mounted once in the root
 * layout; anywhere in the app can call `toast.error(...)` / `toast.success(...)`.
 * Colours and type come from the --toastify-* variables in globals.css.
 */
export function Toaster() {
  return (
    <ToastContainer
      position="top-right"
      autoClose={5000}
      newestOnTop
      limit={3}
      closeOnClick
      pauseOnFocusLoss
      draggable
      theme="light"
      transition={Slide}
    />
  );
}
