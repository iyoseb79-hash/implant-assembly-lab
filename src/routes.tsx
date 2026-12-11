import type { RouteObject } from "react-router";
import App from "./App";
import Home from "./pages/Home";
import Assembly from "./pages/Assembly";
import Compare from "./pages/Compare";
import Results from "./pages/Results";
import { TeacherDetail, TeacherHome } from "./pages/Teacher";

// Every page of the app is listed here, and only here. main.tsx builds the router from this
// array and exposes it as window.__baze.routes so the BAZE preview can list the pages.
// App (src/App.tsx) is the shell around every page; it renders the current page in <Outlet />.
// A page only the owner opens carries handle: { owner: true }: the preview's page list groups it
// apart from the visitor pages. The owner layer is in src/owner/ (src/owner/OWNER.md).
export const routes: RouteObject[] = [
  {
    element: <App />,
    children: [
      { index: true, element: <Home /> },
      { path: "assemble/:kind", element: <Assembly /> },
      { path: "compare", element: <Compare /> },
      { path: "results/:id", element: <Results /> },
      { path: "teacher", element: <TeacherHome /> },
      { path: "teacher/results/:id", element: <TeacherDetail /> },
      { path: "*", element: <p>화면을 찾을 수 없어요. 상단에서 과제 홈으로 돌아가세요.</p> },
    ],
  },
];
