/* Generalized Concepts: the few moves that keep coming back across computer science.
   Each concept has the abstract idea, then instances from different areas. Every instance says
   what problem it solved, how the move shows up there, what new cost the move created, and the
   fix someone found for that cost. `by` names the concept that fix is built from, which gives
   the "builds on" links between concepts.

   Links point at chapters elsewhere in the hub: "db:07" means topics/databases chapter 7. */
window.CONCEPTS = {
  areas: {
    os:   { name: "OS" },
    net:  { name: "Networks" },
    db:   { name: "Databases" },
    dist: { name: "Distributed" },
    lang: { name: "Languages" },
    arch: { name: "Architecture" },
    algo: { name: "Algorithms" },
    ml:   { name: "ML / LLMs" },
    comp: { name: "Compilers" },
    emb:  { name: "Embedded" }
  },

  guides: {
    db:   { path: "topics/databases/", name: "Databases" },
    os:   { path: "guide/os/", name: "OS & Networks" },
    cpp:  { path: "guide/cpp/", name: "C++" },
    arch: { path: "topics/comp-arch/", name: "Comp arch" },
    llm:  { path: "topics/llms/", name: "LLMs" },
    comp: { path: "topics/compilers/", name: "Compilers" },
    el:   { path: "topics/embedded-linux/", name: "Embedded Linux" },
    ec:   { path: "topics/embedded-c/", name: "Embedded C" },
    ag:   { path: "topics/agents/", name: "Agents" },
    java: { path: "langs/java/", name: "Java" },
    py:   { path: "langs/python/", name: "Python" }
  },

  concepts: [
    {
      id: "indirection", name: "Indirection", tag: "Name it instead of holding it",
      idea: "Put a name or mapping between the user and the thing. The user keeps the name; the thing behind it can move, be shared, be swapped or be faked, and the user never notices.",
      why: "The mapping becomes a control point. Whoever owns the table decides where each name points, so you can relocate, share, protect or intercept without touching the code that holds the name.",
      cost: "Every access pays an extra lookup, and the mapping is one more thing to keep consistent. Too many levels and nobody can follow what points where.",
      signals: [
        "You need to move, resize or replace something while other code still holds references to it.",
        "Many users should each believe they own a resource alone.",
        "You want to intercept or redirect every access to something."
      ],
      instances: [
        { area: "os", name: "Virtual memory",
          problem: "Processes need isolation and a clean contiguous address space, but physical RAM is shared and fragmented.",
          move: "A per-process page table maps virtual pages to physical frames. The program only ever sees virtual addresses.",
          cost: "Every load and store would need extra memory reads to walk the table.",
          fix: "The TLB caches recent translations, so most accesses skip the walk entirely.", by: "caching" },
        { area: "os", name: "File descriptors",
          problem: "User code must not hold raw kernel pointers to files, sockets and pipes.",
          move: "A small integer indexes a per-process table that points at the kernel's open-file object.",
          cost: "Programs hard-code fd 0, 1 and 2 for input and output, which looks like it ties them to the terminal.",
          fix: "dup2 rewires what fd 1 points at before exec, so the shell's redirection and pipes work under programs that never know.", by: "indirection" },
        { area: "net", name: "DNS", link: "os:04",
          problem: "Servers change IP addresses, and humans can't remember numbers.",
          move: "Clients hold a name; resolvers map it to the current address.",
          cost: "A lookup before every connection adds round trips.",
          fix: "Resolvers cache answers for a TTL the owner chooses, trading freshness for speed.", by: "leases" },
        { area: "lang", name: "Virtual dispatch (vtable)", link: "cpp:02",
          problem: "Call the right method without knowing the concrete type at compile time.",
          move: "Each object points at its class's table of function pointers; a call goes through the table.",
          cost: "An indirect call blocks inlining and can mispredict.",
          fix: "JITs record the types they actually see at a call site and inline the common one behind a cheap type check (an inline cache).", by: "speculation" },
        { area: "db", name: "Secondary index", link: "db:02",
          problem: "Find rows by a column other than the primary key without scanning the table.",
          move: "The index maps column value to a row id or primary key; the row lives elsewhere.",
          cost: "Every match costs a second lookup into the table.",
          fix: "A covering index stores the needed columns inside the index, so the query never visits the table.", by: "caching" },
        { area: "lang", name: "Moving garbage collectors", link: "java:05",
          problem: "Free memory fragments; compaction must move live objects that others point to.",
          move: "Java references are opaque, so the runtime is free to change what address they hold.",
          cost: "While objects are being copied, some references point at the old copy.",
          fix: "The old copy holds a forwarding pointer to the new one, and a barrier follows it, so the program keeps running during concurrent compaction (ZGC, Shenandoah).", by: "indirection" }
      ],
      compare: {
        a: 0, b: 2,
        same: "Both map a stable name to a changing location, both are too slow to consult on every use, and both put a cache in front (TLB, resolver cache).",
        diff: "A stale TLB entry means reading the wrong memory, so the OS invalidates it eagerly with a shootdown. A stale DNS answer only means slower failover, so DNS lets it expire on a timer.",
        lesson: "How much staleness the consumer can survive decides between eager invalidation and time-based expiry."
      }
    },

    {
      id: "hierarchy", name: "Hierarchy", tag: "Split one huge map into levels",
      idea: "When a flat table is too big or too sparse, turn it into a tree of smaller tables. Each level narrows the search, and parts nobody uses never get built.",
      why: "Lookups take a logarithmic number of steps, empty regions cost nothing, and each subtree can be owned, cached or delegated on its own.",
      cost: "More hops per lookup, the top levels get hot, and trees with arbitrary keys need balancing.",
      signals: [
        "The key space is huge but mostly empty.",
        "Ownership needs to be delegated: different parties control different ranges.",
        "A flat table won't fit in memory or in one unit of transfer."
      ],
      instances: [
        { area: "os", name: "Multi-level page tables",
          problem: "A flat page table for a 48-bit address space needs 2^36 entries, about 512 GB per process.",
          move: "A 4-level radix tree, 9 address bits per level. Unused regions have no lower tables at all.",
          cost: "A TLB miss now costs four dependent memory reads.",
          fix: "Huge pages stop the walk a level early, and page-walk caches keep the upper levels close.", by: "caching" },
        { area: "net", name: "DNS delegation and CIDR routes", link: "os:04",
          problem: "No single server can hold every name, and no router can hold a route per address.",
          move: "Root, then TLD, then each organisation's own servers. IP prefixes aggregate whole blocks into one route.",
          cost: "The root is consulted by everyone.",
          fix: "Root servers are replicated with anycast, and resolvers cache TLD referrals for days.", by: "replication" },
        { area: "db", name: "B+ tree", link: "db:02",
          problem: "Disk seeks are expensive, and a binary tree over a billion keys is 30 levels deep.",
          move: "Nodes are sized to a disk page with hundreds of children, so a billion keys fit in 3 or 4 levels.",
          cost: "Inserts split nodes, and concurrent splits can race with readers.",
          fix: "B-link trees add a right-sibling pointer so a reader that lands mid-split just follows it, with no tree-wide latch.", by: "indirection" },
        { area: "arch", name: "Cache hierarchy", link: "arch:02",
          problem: "Memory that's both big and fast doesn't exist.",
          move: "L1, L2, L3 and DRAM, each bigger and slower than the one above.",
          cost: "A miss at every level adds up all their latencies.",
          fix: "Hardware prefetchers fetch the next lines before you ask, overlapping the misses.", by: "speculation" },
        { area: "algo", name: "Segment tree",
          problem: "Range queries and point updates on an array, both fast.",
          move: "A tree of partial aggregates; any range is a union of O(log n) nodes.",
          cost: "A range update would touch every leaf in the range.",
          fix: "Lazy propagation parks the update at the covering node and pushes it down only when a later query passes through.", by: "laziness" },
        { area: "ml", name: "HNSW vector index", link: "ag:02",
          problem: "Nearest-neighbour search over millions of embeddings without comparing against all of them.",
          move: "A stack of proximity graphs: sparse upper layers for long jumps, dense lower layers for the final steps.",
          cost: "The index is large and slow to build.",
          fix: "Product quantization compresses the stored vectors so the index fits in RAM.", by: "approximation" }
      ],
      compare: {
        a: 0, b: 2,
        same: "Both are high-fanout trees with nodes sized to the unit of transfer (a page), so a lookup is a handful of hops and the top levels stay hot in cache.",
        diff: "Page tables index a fixed, dense key space by slicing address bits, so they never rebalance. B+ trees index arbitrary keys, so they split and merge to stay balanced.",
        lesson: "If you control the key space, slice it by bits (a radix tree). If you don't, compare keys and balance."
      }
    },

    {
      id: "caching", name: "Caching", tag: "Keep a close copy of something expensive",
      idea: "Store recent or likely results nearer to whoever needs them, so repeat requests skip the slow path.",
      why: "Real workloads have locality (what was used recently gets used again, along with its neighbours) and skew (a few items get most requests).",
      cost: "Copies go stale, memory is limited so something must be evicted, a cold cache is slow, and many clients missing at once can stampede the origin.",
      signals: [
        "The same expensive request or computation repeats.",
        "Latency is dominated by distance: disk, network or another chip.",
        "Reads far outnumber writes and a few keys are hot."
      ],
      instances: [
        { area: "arch", name: "CPU caches and coherence", link: "arch:03",
          problem: "DRAM is around 100 times slower than a register.",
          move: "Each core keeps recently used lines in its own L1 and L2.",
          cost: "Two cores can hold different values for the same address.",
          fix: "MESI: a core must own a line exclusively to write it, and every other copy is invalidated first.", by: "leases" },
        { area: "os", name: "TLB",
          problem: "Page-table walks on every access.",
          move: "A small hardware cache of virtual-to-physical translations.",
          cost: "On a context switch every entry belongs to the wrong process, so flushing it throws away all the work.",
          fix: "PCID/ASID tags each entry with its address space, so entries from several processes coexist.", by: "versioning" },
        { area: "db", name: "Buffer pool", link: "db:01",
          problem: "Pages on disk are thousands of times slower than pages in RAM.",
          move: "Keep hot pages in a fixed memory pool with an eviction policy.",
          cost: "One big sequential scan pushes out every hot page under plain LRU.",
          fix: "Large scans get a small private ring buffer (PostgreSQL), or the policy counts how often a page is used, not just how recently (LRU-K).", by: "partitioning" },
        { area: "net", name: "HTTP caching and CDNs", link: "os:05",
          problem: "The origin is far away and can't serve every user.",
          move: "Browsers and edge servers keep copies of responses.",
          cost: "Users might see old content.",
          fix: "max-age bounds how stale a copy can be, and an ETag lets the cache ask \"still this version?\" for a tiny 304 reply.", by: "hashing" },
        { area: "algo", name: "Memoization and DP",
          problem: "Naive recursion recomputes the same subproblem exponentially often.",
          move: "Store each subproblem's answer the first time.",
          cost: "Memory for every state.",
          fix: "When the recurrence only looks back a row or two, keep only those rows (rolling arrays).", by: "laziness" },
        { area: "ml", name: "LLM KV cache", link: "llm:03",
          problem: "Each new token would recompute keys and values for every earlier token.",
          move: "Keep each layer's K and V for past tokens and only compute the new token's.",
          cost: "The cache grows with sequence length times batch size, and contiguous reservations waste most of GPU memory.",
          fix: "PagedAttention stores it in fixed blocks behind a block table, exactly like virtual memory.", by: "indirection" }
      ],
      compare: {
        a: 0, b: 5,
        same: "Both avoid refetching or recomputing recent data, and capacity is the hard limit in both.",
        diff: "A CPU cache is transparent and evicts freely, since a miss only costs time. A KV cache entry can't be dropped mid-request without recomputing, so it's managed explicitly, like an OS manages memory.",
        lesson: "The price of a miss decides who manages the cache: hardware or runtime for cheap misses, explicit allocation for expensive ones."
      }
    },

    {
      id: "logging", name: "Log first, act second", tag: "Write down the intent before doing it",
      idea: "Append a record of the change to a sequential log before changing the real structure. The log is the truth; everything else can be rebuilt from it.",
      why: "Sequential appends are fast and easy to make atomic. Replaying the log gives you crash recovery, replication and an audit trail from the same mechanism.",
      cost: "Every change is written twice, the log grows forever, and replaying from the beginning takes too long.",
      signals: [
        "A crash halfway through an update must not leave things corrupt.",
        "Several machines need the same state in the same order.",
        "You need history: undo, audit or time travel."
      ],
      instances: [
        { area: "db", name: "Write-ahead logging (ARIES)", link: "db:07",
          problem: "A crash mid-transaction leaves pages half-updated on disk.",
          move: "Log every change and flush the log before the data page; recovery redoes and undoes from the log.",
          cost: "Recovery would replay the log from the dawn of time.",
          fix: "Checkpoints bound how far back replay starts, and a per-page LSN makes redo skip changes already on disk.", by: "idempotence" },
        { area: "os", name: "Journaling filesystems",
          problem: "A crash between related metadata writes (inode, bitmap, directory entry) corrupts the filesystem.",
          move: "Write the whole group to a journal, commit it, then apply it in place.",
          cost: "Data is written twice.",
          fix: "Ordered mode journals only metadata and writes data first. Copy-on-write filesystems (ZFS, btrfs) drop the journal and never overwrite in place.", by: "versioning" },
        { area: "dist", name: "Raft replicated log", link: "db:09",
          problem: "Replicas must apply the same commands in the same order despite crashes.",
          move: "The leader appends each command to its log and replicates it; an entry commits once a majority stores it.",
          cost: "The log grows without bound, and a new replica would have to replay all of it.",
          fix: "Snapshot the state machine and discard the log prefix; lagging followers get the snapshot instead.", by: "versioning" },
        { area: "dist", name: "Kafka",
          problem: "Many services need the same stream of events, each at its own pace.",
          move: "The log itself is the product: an append-only, partitioned, replicated log.",
          cost: "Keeping every event forever is expensive.",
          fix: "Log compaction keeps only the latest record per key, so the log doubles as a table snapshot.", by: "versioning" },
        { area: "emb", name: "Log-structured flash filesystems",
          problem: "Flash can't overwrite in place and wears out if one block is written repeatedly.",
          move: "Always write to the next free spot in a log.",
          cost: "Old versions pile up and fill the device.",
          fix: "A cleaner copies live data out of mostly-dead segments in the background, which also spreads wear evenly.", by: "laziness" }
      ],
      compare: {
        a: 0, b: 2,
        same: "Both append the intent, treat it as committed once durable, apply it to the real state later, and rebuild by replay.",
        diff: "WAL is durable on one machine, where commit means fsync. In Raft, commit means a majority of machines have the entry, so the log also fixes the order across nodes.",
        lesson: "Change what \"durable\" means (one disk, or a majority of machines) and the same log gives you recovery or replication."
      }
    },

    {
      id: "batching", name: "Batching", tag: "Pay the fixed cost once for many",
      idea: "When every operation carries a fixed overhead, group operations so they share it.",
      why: "Cost is roughly n times the per-item cost plus a fixed cost per call. Batching divides the fixed part by the batch size, and often unlocks vectorised work.",
      cost: "The first item waits for the batch, a failure hits the whole batch, and buffers need memory.",
      signals: [
        "Many small operations each pay a syscall, round trip, fsync or kernel launch.",
        "Throughput matters more than the latency of any single item.",
        "Hardware is far more efficient on wide chunks (SIMD, GPUs, disks)."
      ],
      instances: [
        { area: "db", name: "Group commit", link: "db:07",
          problem: "One fsync per commit caps a database at a few hundred commits per second on disk.",
          move: "Commits that arrive close together share one log flush.",
          cost: "A fixed wait would add latency when the system is idle.",
          fix: "Batch only what queued up while the previous fsync was running, so batches grow under load and vanish when idle.", by: "pipelining" },
        { area: "net", name: "Nagle's algorithm", link: "os:05",
          problem: "Interactive apps sending 1-byte writes waste a 40-byte header on each.",
          move: "Hold small segments until the previous one is acknowledged, then send them together.",
          cost: "Combined with delayed ACKs it stalls request-response traffic for up to 200 ms.",
          fix: "Latency-sensitive apps set TCP_NODELAY and batch at the application layer instead.", by: "batching" },
        { area: "db", name: "Vectorised execution", link: "db:03",
          problem: "Tuple-at-a-time iterators pay a virtual call and branch per row per operator.",
          move: "Operators pass batches of around a thousand values in columnar arrays.",
          cost: "Some operators (joins, filters) produce ragged batches.",
          fix: "Selection vectors mark which rows survive without copying, keeping batches full and SIMD-friendly.", by: "indirection" },
        { area: "algo", name: "Dynamic array growth", link: "cpp:23",
          problem: "Reallocating on every push_back makes n pushes cost O(n^2).",
          move: "Grow capacity geometrically, so reallocations get rarer as the array grows.",
          cost: "Up to half the capacity may sit unused.",
          fix: "shrink_to_fit when done, or reserve the size up front when it's known.", by: "batching" },
        { area: "ml", name: "Continuous batching in LLM serving", link: "llm:03",
          problem: "Decoding one request at a time leaves the GPU idle, since loading the weights dominates.",
          move: "Run many requests through the same forward pass.",
          cost: "Static batches wait for their longest request while finished slots sit empty.",
          fix: "Re-form the batch every decode step: finished requests leave and new ones join immediately.", by: "partitioning" },
        { area: "os", name: "io_uring",
          problem: "Each syscall pays a user-kernel crossing, made worse by Spectre mitigations.",
          move: "Queue many I/O requests in a shared ring and submit them with one call, or none with kernel polling.",
          cost: "Completions arrive out of order.",
          fix: "Each entry carries a user tag that comes back with its result.", by: "indirection" }
      ],
      compare: {
        a: 0, b: 4,
        same: "Both share one expensive step (an fsync, a pass over the weights) among whoever is waiting, and neither uses a fixed timer: the batch is whatever is ready when the resource frees up.",
        diff: "A commit batch succeeds or fails together. LLM batch members join and leave independently at every step.",
        lesson: "The best batches form on their own while the resource is busy, so they cost nothing when the system is idle."
      }
    },

    {
      id: "laziness", name: "Laziness", tag: "Don't do it until someone needs it",
      idea: "Defer work until its result is actually demanded. Often it's never demanded at all.",
      why: "Lots of copied memory is never written, lots of loaded code never runs and lots of computed values are never read. Deferred work can also be batched later.",
      cost: "The bill arrives at an unpredictable moment as a latency spike, and you need bookkeeping to track what's still owed.",
      signals: [
        "An expensive setup step whose result is often unused.",
        "A copy that's usually never modified.",
        "A sequence too big, or infinite, to build up front."
      ],
      instances: [
        { area: "os", name: "Copy-on-write fork", link: "os:01",
          problem: "fork copying a whole address space, only for the child to call exec and throw it away.",
          move: "Parent and child share pages read-only; a page is copied on the first write fault.",
          cost: "Page-table setup and faults still cost something in large processes.",
          fix: "posix_spawn and vfork skip even that for the fork-then-exec case.", by: "laziness" },
        { area: "os", name: "Demand paging and overcommit",
          problem: "Programs reserve far more memory than they ever touch.",
          move: "A physical page is allocated only on the first touch.",
          cost: "If everyone cashes in their promises, memory runs out at some random later write.",
          fix: "The OOM killer picks a victim, and cgroups cap each group's share.", by: "partitioning" },
        { area: "lang", name: "Generators", link: "py:10",
          problem: "Building a full list just to iterate over it once.",
          move: "yield produces one value per next() call and freezes its frame in between.",
          cost: "A generator can only be consumed once and has no length.",
          fix: "Chain generators into pipelines (itertools) so memory stays constant end to end.", by: "pipelining" },
        { area: "lang", name: "Lazy class loading", link: "java:02",
          problem: "Loading every class at startup is slow, and most never run.",
          move: "A class loads and initialises the first time it's used.",
          cost: "The first request after startup is slow (JIT and loading both cold).",
          fix: "Class-data sharing archives and AOT caches snapshot the warmed-up state.", by: "caching" },
        { area: "db", name: "Tombstones and vacuum", link: "db:06",
          problem: "Physically removing a row immediately would break readers who can still see it.",
          move: "Mark it deleted now and reclaim the space later.",
          cost: "Dead rows bloat tables and slow scans.",
          fix: "Autovacuum runs in the background and only reclaims rows older than the oldest open snapshot.", by: "versioning" },
        { area: "lang", name: "Copy elision", link: "cpp:21",
          problem: "Returning objects by value would copy them.",
          move: "Construct the result directly in the caller's storage, so the copy never happens.",
          cost: "Doesn't apply when different return paths return different named objects.",
          fix: "Move semantics make whatever copying is left cheap.", by: "indirection" }
      ],
      compare: {
        a: 0, b: 2,
        same: "Both delay producing data until the consumer touches it, and most of the time it never gets produced.",
        diff: "COW is triggered by a hardware fault, invisible to the program. A generator is triggered by an explicit next(), visible in the code.",
        lesson: "Laziness can live under an abstraction (faults, proxies) or in the interface (iterators). Hiding it is convenient; showing it makes the cost predictable."
      }
    },

    {
      id: "versioning", name: "Versioning / immutability", tag: "Never overwrite, write a new version",
      idea: "Don't mutate in place. Create a new version, publish it, and let existing readers keep the consistent version they started with.",
      why: "Readers never block writers or see half-written state. Old versions give you snapshots, undo and safe sharing for free.",
      cost: "Extra space, and garbage: somebody must decide when an old version can never be read again.",
      signals: [
        "Readers and writers block each other.",
        "You want snapshots, undo, audit or time travel.",
        "Data is shared across threads or machines and must not change underneath them."
      ],
      instances: [
        { area: "db", name: "MVCC", link: "db:06",
          problem: "Readers holding locks block writers, and writers block readers.",
          move: "Each update writes a new row version stamped with transaction IDs; each reader sees the versions visible to its snapshot.",
          cost: "Old versions pile up.",
          fix: "Vacuum (PostgreSQL) or undo-log purge (InnoDB) frees versions older than the oldest open snapshot.", by: "laziness" },
        { area: "db", name: "LSM trees", link: "db:02",
          problem: "Random in-place updates are slow on disk and SSD.",
          move: "Buffer writes in memory, then flush immutable sorted files; newer files shadow older ones.",
          cost: "A read may check many files.",
          fix: "A Bloom filter per file skips files that surely lack the key, and compaction merges files in the background.", by: "approximation" },
        { area: "dist", name: "Git",
          problem: "Many people editing the same tree, with full history.",
          move: "Every commit is an immutable snapshot that points at its parents.",
          cost: "Snapshots of a large repo would be huge.",
          fix: "Content addressing shares every unchanged file and directory between snapshots for free.", by: "hashing" },
        { area: "lang", name: "Immutable strings", link: "java:04",
          problem: "Shared mutable strings are unsafe as map keys and between threads.",
          move: "String never changes; every 'modification' makes a new string.",
          cost: "Loops that concatenate allocate a new string each time.",
          fix: "StringBuilder mutates privately, then publishes one immutable result. Immutability also lets the hash be cached and literals be interned.", by: "batching" },
        { area: "os", name: "RCU in the Linux kernel", link: "el:03",
          problem: "Read-mostly kernel structures shouldn't make readers take locks.",
          move: "A writer copies, modifies and atomically swaps a pointer; readers carry on without locks.",
          cost: "When is it safe to free the old copy?",
          fix: "Wait for a grace period, after every CPU has passed a quiescent point, then free it.", by: "laziness" },
        { area: "dist", name: "CRDTs",
          problem: "Replicas accept writes offline and must converge without coordinating.",
          move: "State only grows, through merges that are commutative, associative and idempotent.",
          cost: "Metadata (tombstones, version vectors) grows.",
          fix: "Prune once every replica is known to have seen an update (causal stability).", by: "versioning" }
      ],
      compare: {
        a: 0, b: 4,
        same: "A writer builds a new version while readers keep the old one, and the old one is freed only once no reader can still see it.",
        diff: "MVCC tracks visibility per transaction with IDs and snapshots. RCU tracks nothing per reader; it just waits until every CPU has passed a quiescent point, which is far cheaper but only works for short reads.",
        lesson: "The hard part of immutability is reclamation. Choose by how long readers hold on: transactions need per-reader tracking, short kernel reads don't."
      }
    },

    {
      id: "partitioning", name: "Partitioning", tag: "Split so the pieces don't fight",
      idea: "Divide data or work into pieces that can be handled independently, so they don't contend and can scale out.",
      why: "Contention disappears when nobody shares, and smaller pieces fit in one cache, one memory or one machine.",
      cost: "Operations that span pieces get expensive, one hot piece can dominate (skew), and changing the split means moving data.",
      signals: [
        "One lock, queue or node is the bottleneck.",
        "The data no longer fits on one machine or in memory.",
        "Work items are mostly independent."
      ],
      instances: [
        { area: "dist", name: "Sharding", link: "db:08",
          problem: "One database can't hold or serve all the data.",
          move: "Split by key range or key hash across nodes.",
          cost: "With hash mod N, adding one node moves almost every key.",
          fix: "Consistent hashing with virtual nodes moves only about 1/N of the keys.", by: "indirection" },
        { area: "os", name: "Per-CPU run queues", link: "os:01",
          problem: "One global run queue lock serialises scheduling on many cores.",
          move: "Each CPU has its own queue.",
          cost: "One core sits idle while another has a backlog.",
          fix: "Idle cores steal work from busy ones (work stealing, periodic load balancing).", by: "partitioning" },
        { area: "lang", name: "Lock striping (ConcurrentHashMap)", link: "java:11",
          problem: "One lock around a hash map serialises every thread.",
          move: "Java 7 split the map into segments, each with its own lock.",
          cost: "Contention still happens within a segment, and size() must visit them all.",
          fix: "Java 8 went per-bin: a CAS for empty bins and a lock on the bin head otherwise, with counter cells for size.", by: "speculation" },
        { area: "db", name: "Grace hash join", link: "db:03",
          problem: "Joining two tables that don't fit in memory.",
          move: "Hash both tables into buckets on the join key, so matching rows land in the same bucket pair, and join one pair at a time.",
          cost: "One skewed key makes one bucket too big.",
          fix: "Re-partition that bucket recursively with a different hash function.", by: "partitioning" },
        { area: "lang", name: "Per-thread arenas", link: "cpp:15",
          problem: "A global malloc lock under many threads.",
          move: "Each thread allocates from its own arena or cache (tcmalloc, jemalloc).",
          cost: "Memory freed by another thread has to find its way home.",
          fix: "Batch remote frees back to the owning arena.", by: "batching" },
        { area: "ml", name: "Model parallelism", link: "llm:03",
          problem: "Model weights don't fit on one GPU.",
          move: "Split layers across GPUs (pipeline parallelism) or split each matrix (tensor parallelism).",
          cost: "GPUs wait on each other (pipeline bubbles, all-reduce traffic).",
          fix: "Micro-batches keep every stage busy.", by: "pipelining" }
      ],
      compare: {
        a: 0, b: 3,
        same: "Both hash keys so related records land together, then work on each group alone.",
        diff: "Shards are long-lived and must rebalance as nodes come and go. Hash-join buckets are temporary, rebuilt for each query, so the fix for skew is just to split again.",
        lesson: "How long a partition lives decides how much you invest in rebalancing."
      }
    },

    {
      id: "replication", name: "Replication", tag: "Keep copies so one loss doesn't matter",
      idea: "Keep several copies of data or service so a failure loses nothing, and reads can be spread out or served closer to users.",
      why: "Independent failures rarely coincide, and reads scale with the number of copies.",
      cost: "Keeping copies consistent: writes cost more, replicas lag, and a network split can produce two leaders.",
      signals: [
        "One failure takes the service down or loses data.",
        "Reads overwhelm a single node.",
        "Users are far from the data."
      ],
      instances: [
        { area: "db", name: "Leader-follower replication", link: "db:08",
          problem: "Losing the primary loses the database, and it can't serve every read.",
          move: "Followers apply the primary's log stream and serve reads.",
          cost: "A user writes and then reads from a follower that hasn't caught up.",
          fix: "Read-your-writes: the client remembers its last write's log position and a replica waits until it reaches it.", by: "versioning" },
        { area: "dist", name: "Quorums (Dynamo-style)",
          problem: "A single leader is a bottleneck and an outage risk.",
          move: "Write to W of N replicas and read from R. If R + W > N, every read overlaps the latest write.",
          cost: "Concurrent writes to different replicas conflict.",
          fix: "Version vectors detect true conflicts, and the app or a CRDT merges them.", by: "versioning" },
        { area: "dist", name: "Consensus (Raft, Paxos)", link: "db:09",
          problem: "Replicas must agree even when nodes crash and messages are lost.",
          move: "A majority must accept each entry, so any two majorities overlap.",
          cost: "Two nodes may both believe they're the leader after a partition.",
          fix: "Terms (epochs): every message carries the term, and anything from an older term is rejected.", by: "versioning" },
        { area: "arch", name: "Cache lines across cores", link: "arch:03",
          problem: "Each core wants the data in its own cache.",
          move: "Lines are replicated into each core's private cache.",
          cost: "Cores writing different variables that share a line keep invalidating each other (false sharing).",
          fix: "Pad or align hot per-thread data to separate lines.", by: "partitioning" },
        { area: "ml", name: "Data-parallel training",
          problem: "Training on one GPU is too slow.",
          move: "Every GPU holds a full model copy and trains on different data.",
          cost: "Gradients must be averaged every step, and a naive parameter server bottlenecks.",
          fix: "Ring all-reduce: each GPU sends and receives only 2(N-1)/N of the data, whatever N is.", by: "pipelining" }
      ],
      compare: {
        a: 1, b: 2,
        same: "Both rely on majorities (or R + W > N) overlapping, so at least one node in any read set has seen the latest write.",
        diff: "Raft has one leader ordering all writes, so there are no conflicts but there's a failover pause. Dynamo has no leader, so it's always writable but must detect and merge conflicts.",
        lesson: "With replication you choose where to pay: coordinate before the write (leader) or reconcile after it (merge)."
      }
    },

    {
      id: "speculation", name: "Speculation", tag: "Guess, check, undo if wrong",
      idea: "Go ahead assuming the common case, check afterwards, and roll back the rare times you were wrong.",
      why: "When guesses are usually right, an occasional rollback costs less than always waiting for certainty.",
      cost: "Wasted work on wrong guesses, machinery to roll back, and the side effects of a wrong guess can leak (Spectre).",
      signals: [
        "A decision blocks progress but is usually predictable.",
        "Conflicts are possible but rare.",
        "Checking an answer is cheaper than producing it."
      ],
      instances: [
        { area: "arch", name: "Branch prediction", link: "arch:01",
          problem: "A deep pipeline would stall at every branch until the condition is known.",
          move: "Predict the direction, execute down that path, and squash it if wrong.",
          cost: "Squashed instructions still leave traces in the cache, which Spectre reads.",
          fix: "Speculation barriers, index masking and retpolines on sensitive paths.", by: "speculation" },
        { area: "db", name: "Optimistic concurrency control", link: "db:06",
          problem: "Locking costs too much when transactions rarely conflict.",
          move: "Run without locks, then validate at commit that nothing you read has changed.",
          cost: "Under contention transactions keep aborting and redoing work.",
          fix: "Hybrids: fall back to locks for hot rows, or validate per row with version numbers.", by: "versioning" },
        { area: "lang", name: "JIT speculative optimisation", link: "java:06",
          problem: "Dynamic dispatch and unknown types make naive compiled code slow.",
          move: "Compile assuming what profiling saw (this receiver type, this branch never taken), guarded by cheap checks.",
          cost: "Assumptions break when a new class loads or a rare branch is finally taken.",
          fix: "Deoptimisation: rebuild the interpreter frame mid-method and continue there, then re-profile.", by: "logging" },
        { area: "lang", name: "Optimistic reads (StampedLock, seqlock)", link: "java:10",
          problem: "Readers taking a lock bounce its cache line between cores.",
          move: "Read a version stamp, read the data, then check the stamp hasn't changed.",
          cost: "A writer in the middle forces a retry, and readers can starve.",
          fix: "After a failed attempt, fall back to a real read lock.", by: "leases" },
        { area: "ml", name: "Speculative decoding", link: "llm:03",
          problem: "Big models produce one token per expensive forward pass.",
          move: "A small draft model guesses k tokens, and the big model checks them all in one pass.",
          cost: "Wrong drafts waste the draft compute.",
          fix: "Accept the longest correct prefix plus one corrected token. A rejection scheme keeps the output distribution exactly the big model's.", by: "batching" }
      ],
      compare: {
        a: 0, b: 4,
        same: "Cheap guesses run ahead, the authoritative path verifies them, and the wrong suffix is thrown away.",
        diff: "A CPU's verification is nearly free because the branch resolves anyway. An LLM wins because checking k tokens costs one batched pass, the same as producing one.",
        lesson: "Speculation pays off when verifying is cheaper than generating, often because verification can be batched."
      }
    },

    {
      id: "leases", name: "Leases and timeouts", tag: "Hand out ownership that expires",
      idea: "Grant a right for a bounded time. The holder must renew it; if they die or go silent, the right returns automatically.",
      why: "You can't tell a dead node from a slow one. Expiry turns that impossible question into simply waiting.",
      cost: "It depends on clocks behaving, a crash means waiting out the lease, and renewals add traffic.",
      signals: [
        "Someone might hold a resource and die without telling anyone.",
        "You can't distinguish dead from slow.",
        "Cached data needs a staleness bound without notifying every holder."
      ],
      instances: [
        { area: "net", name: "DHCP leases", link: "os:04",
          problem: "Laptops take IP addresses and leave without saying goodbye.",
          move: "Addresses are leased for a period and renewed at half-time.",
          cost: "Short leases flood the server with renewals; long ones hoard addresses.",
          fix: "Tune lease length to how often devices churn: short on guest Wi-Fi, long in the office.", by: "leases" },
        { area: "net", name: "TCP retransmission timeout", link: "os:05",
          problem: "Was the segment lost, or is the network just slow?",
          move: "Retransmit if no ACK arrives within the RTO.",
          cost: "A fixed timeout either fires spuriously or waits too long.",
          fix: "Jacobson's estimator tracks the RTT mean and variance, and three duplicate ACKs trigger fast retransmit before the timer.", by: "speculation" },
        { area: "dist", name: "Distributed locks and leader leases",
          problem: "A lock holder can crash while holding the lock.",
          move: "The lock expires unless renewed (Chubby, etcd, ZooKeeper sessions).",
          cost: "A GC pause outlasts the lease; the old holder wakes up still believing it holds the lock.",
          fix: "Fencing tokens: each grant carries a rising number, and storage rejects writes with an older one.", by: "versioning" },
        { area: "net", name: "Cache TTLs", link: "os:05",
          problem: "The origin can't notify every cache when data changes.",
          move: "Each cached item is valid for a set time.",
          cost: "Everyone's copy expires at once and stampedes the origin.",
          fix: "Add jitter to expiries, let one request refresh while others get the stale copy (stale-while-revalidate), or coalesce misses.", by: "batching" },
        { area: "emb", name: "Watchdog timers", link: "ec:03",
          problem: "Firmware can hang with nobody around to press reset.",
          move: "Software must kick the watchdog regularly, or the hardware resets the chip.",
          cost: "A stuck task can keep kicking while the rest of the system is dead.",
          fix: "Kick only after every critical task has checked in for this period.", by: "leases" }
      ],
      compare: {
        a: 0, b: 2,
        same: "Both grant exclusive use for a bounded time, and silence means the grant is lost.",
        diff: "A duplicated IP address is a nuisance; two lock holders corrupt data. So locks add fencing tokens, letting the resource itself reject the stale holder.",
        lesson: "A lease alone assumes the holder notices it has expired. When the damage would be real, have the resource check a version number."
      }
    },

    {
      id: "hashing", name: "Content addressing", tag: "Name things by what they are",
      idea: "Derive an item's name from a hash of its content. Same content gives the same name; changed content gives a new name.",
      why: "Deduplication comes free, integrity checks come free, and a cached name can never go stale because content can't change under it.",
      cost: "Computing the hash, and nothing can be updated in place, since every change is a new name.",
      signals: [
        "The same data is stored or sent many times.",
        "You need to check data wasn't corrupted or tampered with.",
        "Cache invalidation is causing pain."
      ],
      instances: [
        { area: "dist", name: "Git objects",
          problem: "Store every version of every file without duplicates, and detect corruption.",
          move: "Blobs, trees and commits are named by the hash of their content.",
          cost: "Small changes to big files still store a whole new blob.",
          fix: "Packfiles delta-compress similar objects when the repo is packed.", by: "batching" },
        { area: "dist", name: "Merkle anti-entropy",
          problem: "Find which keys differ between two replicas without sending every key.",
          move: "A hash tree over key ranges; compare roots, then descend only where hashes differ.",
          cost: "Every write changes hashes up to the root.",
          fix: "Rebuild trees periodically in the background instead of on every write (Cassandra repair).", by: "laziness" },
        { area: "net", name: "Fingerprinted asset names", link: "os:05",
          problem: "Browsers cache JS and CSS, and new deploys don't show up.",
          move: "Put the content hash in the file name (app.3f2a1c.js).",
          cost: "The HTML that references the assets still has to be fresh.",
          fix: "Assets get cache-forever headers, and only the small HTML page is revalidated.", by: "caching" },
        { area: "algo", name: "rsync rolling checksum",
          problem: "Sync a huge file over a slow link when only a little has changed.",
          move: "Hash fixed blocks on one side and look for matching blocks on the other.",
          cost: "An insertion shifts every later block, so nothing matches.",
          fix: "A rolling weak hash slides one byte at a time, and a strong hash confirms candidate matches.", by: "approximation" },
        { area: "ml", name: "Prefix caching", link: "llm:03",
          problem: "Many prompts share the same system prompt, and recomputing its KV cache wastes GPU time.",
          move: "Key each KV block by a hash of its tokens plus all the tokens before it.",
          cost: "Shared blocks must not be modified by any one request.",
          fix: "Reference counts, with copy-on-write when a request diverges.", by: "laziness" }
      ],
      compare: {
        a: 0, b: 4,
        same: "Both chain hashes so a block's name covers everything before it: a commit covers its history, and a KV block covers its whole prefix.",
        diff: "Git keeps every object forever. A prefix cache evicts blocks under memory pressure, and the hash is only a lookup key.",
        lesson: "Chained hashes make \"same past\" checkable in O(1), which is why ledgers, git and prefix caches all use them."
      }
    },

    {
      id: "pipelining", name: "Pipelining", tag: "Overlap the stages",
      idea: "Break work into stages and run different items in different stages at the same time.",
      why: "Throughput is set by the slowest stage, not the sum of all of them, and idle resources get used.",
      cost: "Latency per item doesn't improve, dependencies between items cause hazards, and stalls leave bubbles.",
      signals: [
        "Sequential stages use different resources, each idle while the others work.",
        "You're waiting on a round trip before sending the next item.",
        "Latency is fine, but throughput isn't."
      ],
      instances: [
        { area: "arch", name: "Instruction pipeline", link: "arch:01",
          problem: "Fetch, decode, execute and write back done one instruction at a time leaves most of the chip idle.",
          move: "Each stage works on a different instruction every cycle.",
          cost: "An instruction needs a result that hasn't been written back yet (a hazard).",
          fix: "Forwarding routes results straight to the next instruction, and branch prediction fills the gaps after jumps.", by: "speculation" },
        { area: "net", name: "TCP sliding window", link: "os:05",
          problem: "Stop-and-wait sends one segment per round trip, wasting a long, fat link.",
          move: "Keep a window's worth of segments in flight before any ACK.",
          cost: "One lost segment stalls everything behind it (head-of-line blocking).",
          fix: "SACK reports exactly what's missing, and QUIC gives each stream its own ordering so one loss stalls one stream.", by: "partitioning" },
        { area: "db", name: "Iterator pipelines", link: "db:03",
          problem: "Writing each operator's full output to disk before the next starts.",
          move: "Rows flow through scan, filter and project one after another without materialising.",
          cost: "Sort and hash-build must see all their input first (pipeline breakers).",
          fix: "Plan around the breakers, and spill partitions when they don't fit in memory.", by: "partitioning" },
        { area: "emb", name: "DMA double buffering", link: "el:03",
          problem: "The CPU waits while a peripheral fills a buffer.",
          move: "DMA fills buffer A while the CPU processes buffer B, then they swap.",
          cost: "A slow consumer gets lapped by the producer.",
          fix: "Ring buffers with more slots, plus an overrun interrupt.", by: "batching" },
        { area: "comp", name: "Instruction scheduling", link: "comp:04",
          problem: "A load followed immediately by its use stalls in-order cores.",
          move: "Reorder independent instructions to fill the latency slots, and overlap loop iterations (software pipelining).",
          cost: "More values live at once, so registers spill.",
          fix: "Schedule with register pressure in mind, or unroll less.", by: "partitioning" },
        { area: "ml", name: "Pipeline parallelism",
          problem: "Model layers are split across GPUs, and only one GPU works at a time.",
          move: "Different micro-batches occupy different stages at once (GPipe, 1F1B).",
          cost: "Bubbles while the pipeline fills and drains.",
          fix: "More micro-batches per step, and interleaved schedules.", by: "batching" }
      ],
      compare: {
        a: 0, b: 1,
        same: "Both keep several items in flight to hide latency. Pipeline depth matches the bandwidth-delay product, and a stall drains everything behind it.",
        diff: "A CPU hazard is predictable and fixed by forwarding. A TCP loss is random and fixed by retransmission plus selective ACK.",
        lesson: "To fill a pipe, keep about bandwidth times latency of work in flight, then design for what happens when one item stalls."
      }
    },

    {
      id: "approximation", name: "Approximation", tag: "Give up a little exactness for a lot of savings",
      idea: "Accept a bounded, known error in exchange for huge savings in space or time.",
      why: "Many questions only need \"probably\" or \"about\", and the exact answer costs orders of magnitude more.",
      cost: "Wrong answers some of the time, so the error must be one-sided or bounded, and you must know which way it leans.",
      signals: [
        "The answer only needs to be \"probably not\" or \"roughly N\".",
        "The data is too big to store exactly.",
        "A cheap filter could skip most of the expensive work."
      ],
      instances: [
        { area: "db", name: "Bloom filters", link: "db:02",
          problem: "Avoid a disk read just to learn a key isn't there.",
          move: "k hash bits per key in a bit array: a \"no\" is certain, a \"yes\" is only probable.",
          cost: "No deletes, and the false-positive rate climbs as it fills.",
          fix: "Counting or cuckoo filters support deletes; LSM trees rebuild filters during compaction anyway.", by: "versioning" },
        { area: "algo", name: "HyperLogLog and count-min sketch",
          problem: "Count distinct users, or find heavy hitters, over billions of events.",
          move: "HyperLogLog tracks the longest run of leading zeros in hashes (about 2% error in 1.5 KB); count-min keeps several hashed counters.",
          cost: "Counts are estimates, and count-min only ever overestimates.",
          fix: "Sketches merge by union, so you can compute them per shard and combine them.", by: "partitioning" },
        { area: "db", name: "Cardinality estimation", link: "db:04",
          problem: "The optimiser must guess row counts without running the query.",
          move: "Histograms and samples, assuming columns are independent.",
          cost: "Correlated columns throw estimates off by orders of magnitude, giving terrible plans.",
          fix: "Multi-column statistics, and adaptive execution that switches plans mid-flight.", by: "speculation" },
        { area: "ml", name: "Quantization", link: "llm:03",
          problem: "16-bit weights don't fit on the GPU, and memory bandwidth limits decoding.",
          move: "Store weights in 8 or 4 bits with per-group scales.",
          cost: "Outlier values get crushed and accuracy drops.",
          fix: "Keep outliers in higher precision, or calibrate to minimise the layer's output error (GPTQ, AWQ).", by: "partitioning" },
        { area: "ml", name: "Approximate nearest neighbours", link: "ag:02",
          problem: "An exact nearest-neighbour search compares against every vector.",
          move: "Graph or cluster indexes look at only a small fraction (HNSW, IVF).",
          cost: "Some true neighbours are missed (recall below 1).",
          fix: "Over-fetch candidates, then re-rank them with exact distances.", by: "caching" }
      ],
      compare: {
        a: 0, b: 3,
        same: "Both shrink memory dramatically by keeping less information than the exact answer needs.",
        diff: "A Bloom filter's error is one-sided (a \"no\" is always right), so it sits safely in front of the exact path. Quantization's error is two-sided and shows up in the output, so it needs calibration.",
        lesson: "Prefer approximations whose error leans one way, and put them in front of an exact check."
      }
    },

    {
      id: "idempotence", name: "Idempotence", tag: "Make retries safe",
      idea: "Design operations so doing them twice has the same effect as doing them once. Then you can retry freely whenever you're unsure.",
      why: "Over a network you can't tell a lost request from a lost reply. If retries are safe, you never have to.",
      cost: "Some state to remember what's been done, and some operations (increment, append) aren't naturally idempotent.",
      signals: [
        "A timeout leaves you not knowing whether the operation happened.",
        "Delivery is at-least-once.",
        "Recovery may replay work that partly finished."
      ],
      instances: [
        { area: "net", name: "Idempotent HTTP methods and keys", link: "os:05",
          problem: "A client times out on \"charge $50\": retry and maybe double-charge, or give up and maybe lose the sale?",
          move: "PUT and DELETE are idempotent by definition. For POST, the client sends an idempotency key.",
          cost: "The server must store keys and their results.",
          fix: "Keep keys for a bounded window (24 hours, say), then let them expire.", by: "leases" },
        { area: "net", name: "TCP sequence numbers", link: "os:05",
          problem: "Retransmitted segments arrive twice.",
          move: "Every byte has a sequence number, and the receiver drops data it already has.",
          cost: "Sequence numbers wrap around on fast links.",
          fix: "Timestamps (PAWS) tell old wrapped segments from new ones.", by: "versioning" },
        { area: "db", name: "ARIES redo with page LSNs", link: "db:07",
          problem: "Recovery doesn't know which logged changes reached disk before the crash.",
          move: "Each page records the LSN of its last change, and redo skips any log record at or below it.",
          cost: "Undo isn't idempotent: a crash during undo could undo something twice.",
          fix: "Compensation log records log each undo step, so undo is never repeated.", by: "logging" },
        { area: "dist", name: "Kafka idempotent producer",
          problem: "Producer retries after a lost ack write the message twice.",
          move: "Each producer has an id and a sequence number per partition; the broker drops duplicates.",
          cost: "That covers one session and one partition only.",
          fix: "Transactions extend it to atomic writes across partitions plus consumer offsets, which is what Kafka calls exactly-once.", by: "logging" },
        { area: "dist", name: "Two-phase commit recovery", link: "db:09",
          problem: "A participant crashes after voting yes, before hearing the outcome.",
          move: "It logs \"prepared\" and, on restart, asks the coordinator again; applying commit twice is harmless.",
          cost: "If the coordinator is dead, prepared participants block holding their locks.",
          fix: "Replicate the coordinator's decision with consensus (as Spanner does).", by: "replication" }
      ],
      compare: {
        a: 0, b: 1,
        same: "Both attach a unique identity (a key, a sequence number) so the receiver can recognise a repeat and drop it.",
        diff: "TCP's sequence numbers are ordered and implicit. Idempotency keys are arbitrary and must be stored, because requests aren't ordered.",
        lesson: "Exactly-once delivery doesn't exist. Exactly-once effect is at-least-once delivery plus deduplication by identity."
      }
    },

    {
      id: "waist", name: "Narrow waist", tag: "One small interface in the middle",
      idea: "Put a small, stable interface between many things above and many things below. Each side builds only to the interface, so M front ends times N back ends becomes M plus N.",
      why: "Each side can evolve independently, and anything new on one side instantly works with everything on the other.",
      cost: "Anything the waist can't express is lost (an abstraction penalty), and the waist itself is very hard to change.",
      signals: [
        "M producers each need custom glue for N consumers.",
        "You want to swap hardware, languages or vendors without rewriting everything.",
        "Every pair-wise integration is a separate project."
      ],
      instances: [
        { area: "net", name: "IP", link: "os:04",
          problem: "Many applications over many link technologies (Ethernet, Wi-Fi, fibre, cellular).",
          move: "Everything speaks IP datagrams: apps above, links below.",
          cost: "IP is so entrenched it barely changes (IPv6 has taken decades).",
          fix: "Innovate above it (QUIC over UDP) or encapsulate (tunnels, overlays).", by: "indirection" },
        { area: "comp", name: "Compiler IR (LLVM IR)", link: "comp:01",
          problem: "M languages times N CPU targets would need M × N compilers.",
          move: "Front ends emit one IR, optimisations run on the IR, and back ends consume it.",
          cost: "High-level structure (tensors, loops) is lost by the time code reaches a low-level IR.",
          fix: "MLIR stacks several IR levels (dialects) and lowers them step by step.", by: "hierarchy" },
        { area: "lang", name: "JVM and Python bytecode", link: "java:01",
          problem: "Ship one program to every OS and CPU.",
          move: "Compile to portable bytecode and run it on a VM per platform.",
          cost: "Interpreting bytecode is slow.",
          fix: "JIT-compile the hot bytecode to native code at runtime.", by: "speculation" },
        { area: "ml", name: "ONNX", link: "comp:03",
          problem: "Models trained in many frameworks need to run on many accelerators.",
          move: "Export to one standard graph format.",
          cost: "New operators lag behind the frameworks.",
          fix: "Versioned operator sets, plus custom-op escape hatches.", by: "versioning" },
        { area: "os", name: "System calls and POSIX",
          problem: "Programs shouldn't depend on any one kernel's internals or hardware.",
          move: "A fixed set of system calls is the only door into the kernel.",
          cost: "Crossing into the kernel costs time, and the interface can't express new patterns like bulk asynchronous I/O.",
          fix: "New, wider doors: io_uring, eBPF, vDSO for calls that can stay in user space.", by: "batching" }
      ],
      compare: {
        a: 0, b: 1,
        same: "Both turn M × N into M + N, and both became nearly impossible to change once everyone built on them.",
        diff: "IP evolves around itself, with new things built on top. Compilers chose to multiply the waist: MLIR is many waists at different levels of abstraction.",
        lesson: "A narrow waist wins adoption and then freezes. Plan where the innovation will happen: above it, below it, or in new layers."
      }
    }
  ],

  designs: [
    { name: "LSM tree", area: "db", link: "db:02", what: "RocksDB, Cassandra and LevelDB's write path.",
      moves: [
        ["logging", "WAL for durability before the memtable"],
        ["batching", "memtable flushed as one sorted file"],
        ["versioning", "immutable SSTables; newer files shadow older"],
        ["hierarchy", "levels L0..Ln, each about 10× the last"],
        ["approximation", "Bloom filter per file to skip reads"],
        ["laziness", "compaction deferred to the background"]
      ] },
    { name: "vLLM PagedAttention", area: "ml", link: "llm:03", what: "How modern LLM servers manage GPU memory.",
      moves: [
        ["caching", "KV cache to avoid recompute"],
        ["indirection", "block table maps logical blocks to physical ones"],
        ["partitioning", "fixed-size blocks end fragmentation"],
        ["hashing", "prefix blocks shared by content hash"],
        ["laziness", "copy-on-write when parallel samples diverge"],
        ["batching", "continuous batching each decode step"]
      ] },
    { name: "Git", area: "dist", what: "Distributed version control.",
      moves: [
        ["hashing", "objects named by SHA of their content"],
        ["versioning", "commits are immutable snapshots"],
        ["indirection", "branches and HEAD are movable pointers to commits"],
        ["hierarchy", "trees of trees mirror directories"],
        ["batching", "packfiles delta-compress objects together"]
      ] },
    { name: "PostgreSQL write path", area: "db", link: "db:07", what: "What happens on UPDATE ... COMMIT.",
      moves: [
        ["versioning", "MVCC writes a new row version"],
        ["logging", "WAL record before the page is dirtied"],
        ["batching", "group commit shares fsyncs"],
        ["idempotence", "page LSN makes redo safe to repeat"],
        ["laziness", "vacuum reclaims dead versions later"],
        ["caching", "shared buffer pool"]
      ] },
    { name: "Raft / etcd", area: "dist", link: "db:09", what: "Consensus behind Kubernetes' control plane.",
      moves: [
        ["logging", "replicated log of commands"],
        ["replication", "majority must store each entry"],
        ["leases", "election timeouts and leader leases"],
        ["versioning", "terms fence off stale leaders"],
        ["idempotence", "applying an index twice is a no-op"]
      ] },
    { name: "TCP", area: "net", link: "os:05", what: "Reliable byte stream over a lossy network.",
      moves: [
        ["pipelining", "sliding window keeps segments in flight"],
        ["idempotence", "sequence numbers drop duplicates"],
        ["leases", "adaptive retransmission timeout"],
        ["batching", "Nagle and delayed ACKs"],
        ["waist", "rides on IP, so it runs over any link"]
      ] },
    { name: "CDN", area: "net", what: "How a static site loads fast worldwide.",
      moves: [
        ["replication", "copies at edges near users"],
        ["caching", "edge, then regional shield, then origin"],
        ["hierarchy", "tiered caches cut origin load"],
        ["indirection", "DNS or anycast steers you to a nearby edge"],
        ["leases", "TTLs bound staleness"],
        ["hashing", "fingerprinted asset names cache forever"]
      ] },
    { name: "Kafka", area: "dist", what: "Event log shared by many services.",
      moves: [
        ["logging", "the topic is an append-only log"],
        ["partitioning", "topics split into partitions for scale"],
        ["replication", "in-sync replicas per partition"],
        ["batching", "producers batch and compress records"],
        ["indirection", "consumers keep their own offset into the log"],
        ["idempotence", "producer id plus sequence drops retries"]
      ] },
    { name: "HotSpot JIT", area: "lang", link: "java:06", what: "Why Java gets fast after warm-up.",
      moves: [
        ["laziness", "interpret first, compile only hot methods"],
        ["speculation", "optimise for the observed types and branches"],
        ["caching", "inline caches and the code cache"],
        ["indirection", "vtables as the fallback dispatch"],
        ["logging", "deoptimisation metadata rebuilds interpreter frames"]
      ] },
    { name: "Linux fork + exec", area: "os", link: "os:01", what: "Starting a process from a shell.",
      moves: [
        ["indirection", "child gets its own page table over shared frames"],
        ["laziness", "copy-on-write delays copying pages"],
        ["indirection", "dup2 rewires file descriptors before exec"],
        ["caching", "page cache serves the binary without disk reads"]
      ] }
  ]
};
