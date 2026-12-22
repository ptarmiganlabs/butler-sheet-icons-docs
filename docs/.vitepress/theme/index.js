import mermaid from "mermaid";
import DefaultTheme from "vitepress/theme";

// mermaid draws every .mermaid element on its own when the page has loaded.
// vitepress-plugin-mermaid turns that off too late, with its first diagram, so
// mermaid found the plugin's elements still empty and drew 'Syntax error in
// text' in each, and readers saw that until the plugin's own drawing replaced it.
mermaid.startOnLoad = false;

// Nothing else is changed from VitePress's default theme.
export default { extends: DefaultTheme };
