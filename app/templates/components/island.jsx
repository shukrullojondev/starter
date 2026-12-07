import islandNames from "template:islands";

export function Island({ component: Component, props, class: className }) {
  const name = islandNames.get(Component);
  if (!name)
    throw new Error(
      "Island components must be default exports of .island.jsx files",
    );

  return (
    <>
      <div
        data-island={name}
        class={className}
        data-props={JSON.stringify(props)}
      >
        <Component {...props} />
      </div>
      <script type="module" src={"/assets/js/" + name + ".bundle.js"} />
    </>
  );
}
