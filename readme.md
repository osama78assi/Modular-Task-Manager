# Simple Worker Pool

Sometimes we need to schedule tasks in the background. But relying on the event
loop isn't a good idea in many cases because that will cause many problems to
the main thread. Instead we will use worker threads, and simply they become very
messy to use. In my express application I have a file structure similar to the
one in the example folder and when I implemented this registry and worker pool
it helped me a lot. Note that it may need some enhancements if you want to use
it like backpressure handling and retries in case of failure but for me it's
perfect. If you want to make it better and share with me feel free to send a PR.

## task.js

It's the single task you want to register. It accepts the `main` function,
`title`, and two types of hooks: `onSuccess` and `onFailure`. Note that the
title must be unique in the registry where you register the task.

```js
const task = new Task({
    title: "Task1",
    main(payload) {
        // Do something
    },
    onSuccess(resultFromMain) {
        // Insert something in the database or write some logs
    },
    onFailure(error) {
        // Log or do whatever you want
    },
});
```

## taskRegistry.js

It's a simple layer that groups tasks under the same domain and abstracts the
interaction with the worker pool to make the development more intuitive.

```js
// Create a registry for your entire module
const registry = new TaskRegistry(import.meta.url);

// Create the tasks
const task1 = new Task({
    title: "Task1",
    main() {},
});
const task2 = new Task({
    title: "Task2",
    main() {},
});
const task3 = new Task({
    title: "Task3",
    main() {},
});

// Register them
registry.register(task1);
registry.register(task2);
registry.register(task3);

// Later in any place just call
registry.dispatch("Task1");
registry.dispatch("Task2");
registry.dispatch("Task3");
```

## workerPool.js

This is the core of the whole thing. It's a singleton that manages a fixed
number of worker threads (defaults to CPU count). Tasks are queued and
dispatched to free workers in FIFO order. When a worker finishes or crashes, it
gets recycled automatically. You only need to initialize it once with the path
to your worker script.

```js
import workerPool from "./src/workerPool.js";

// Initialize once at app startup
workerPool.init("path/to/workersMain.js");

// That's it — the registries handle dispatching to the pool internally
```

## workersMain.js

This is the worker thread entry point. You don't interact with it directly — it
listens for messages from the pool, dynamically imports the right module, finds
the task by title, runs it, and calls `onSuccess` or `onFailure` depending on
the outcome. It also caches imported modules so repeated tasks don't pay the
import cost again.
