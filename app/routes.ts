import { createElement } from "react";
import { createBrowserRouter } from "react-router";

import { Root } from "@/root";
import { HomePage } from "@/routes/home";

export const router = createBrowserRouter([
  {
    path: "/",
    element: createElement(Root),
    children: [
      {
        index: true,
        element: createElement(HomePage),
      },
    ],
  },
]);
