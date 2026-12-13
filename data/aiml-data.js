/**
 * FORGE (ForgeOS) — AI & ML Engineering (Deep 18-Step Track -> AURA)
 * 5 Stages, 18 Sequential Modules starting from 0% (basics-first).
 */

const AIML_STAGES = [
    { id: 'stage1', title: 'Stage 1: Foundations', subtitle: 'Python, Math, Statistics & Classical Machine Learning', modules: ['01', '02', '03'] },
    { id: 'stage2', title: 'Stage 2: Deep Learning Core', subtitle: 'Neural Networks, PyTorch & Building From Scratch', modules: ['04', '05', '06'] },
    { id: 'stage3', title: 'Stage 3: Language & Generative AI', subtitle: 'NLP, Transformers, LLMs, RAG & Fine-Tuning', modules: ['07', '08', '09', '10', '11'] },
    { id: 'stage4', title: 'Stage 4: Agentic & Multimodal Systems', subtitle: 'Agents, Memory, Voice & Multimodal AI', modules: ['12', '13', '14', '15'] },
    { id: 'stage5', title: 'Stage 5: Production & Capstone', subtitle: 'MLOps/LLMOps, Serving & Flagship AURA Capstone', modules: ['16', '17', '18'] }
];

const AIML_MODULES = [
    {
        id: '01',
        stage: 'stage1',
        name: 'Python for AI',
        icon: '🐍',
        summary: 'Python basics from scratch, OOP, virtual environments, NumPy, Pandas, Matplotlib/Seaborn, and vectorized operations.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'Python basics: variables, control flow, functions, list/dict comprehensions',
            'Object-Oriented Programming (classes, dunder methods, inheritance)',
            'Virtual environments (venv/uv), pip, requirements.txt & project layout',
            'NumPy: ndarrays, broadcasting, indexing, matrix multiplication, vectorization',
            'Pandas: Series, DataFrames, groupby, merge/join, missing data handling',
            'Matplotlib & Seaborn: histograms, scatter, heatmaps, EDA visualization'
        ],
        tasks: [
            'Build a clean CSV exploratory data analysis notebook using Pandas + Seaborn',
            'Benchmark a pure Python loop vs vectorized NumPy matrix operation',
            'Create a reusable Python package structure with venv & type hints'
        ],
        interview: [
            { q: 'Why are NumPy vectorized operations orders of magnitude faster than Python loops?', a: 'NumPy delegates contiguous typed arrays to compiled C/BLAS routines, avoiding Python interpreter bytecode dispatch and per-object boxing overhead.' },
            { q: 'Explain shallow copy vs deep copy in Python and broadcasting rules in NumPy.', a: 'Shallow copies share nested references; deep copies recursively clone. Broadcasting aligns trailing dimensions where sizes are equal or 1.' }
        ]
    },
    {
        id: '02',
        stage: 'stage1',
        name: 'Math + Statistics',
        icon: '📐',
        summary: 'Linear Algebra (vectors/matrices/eigenvalues), Calculus (gradients/chain rule), Probability, Distributions & Hypothesis Testing.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'Vectors, dot product, cosine similarity, norms (L1, L2)',
            'Matrices, rank, inverse, transpose, eigenvalues & eigenvectors, SVD basics',
            'Derivatives, partial derivatives, gradients, Jacobians & chain rule',
            'Gradient descent intuition, convex vs non-convex optimization',
            'Probability: Bayes theorem, conditional probability, independence',
            'Distributions (Normal, Bernoulli, Poisson), variance, covariance & correlation',
            'Hypothesis testing: p-value, t-test, chi-square, A/B testing intuition'
        ],
        tasks: [
            'Implement gradient descent from scratch for a quadratic function and plot convergence',
            'Compute cosine similarity between word/document vectors using NumPy',
            'Simulate Central Limit Theorem with 1,000 random samples and plot distribution'
        ],
        interview: [
            { q: 'What is the geometric meaning of eigenvectors and eigenvalues (and how does PCA use them)?', a: 'Eigenvectors are directions unchanged in span by a linear transformation, scaled by their eigenvalues. PCA projects data onto top eigenvectors of the covariance matrix.' },
            { q: 'Explain Bayes theorem with a spam classification example.', a: 'P(Spam|Word) = P(Word|Spam)P(Spam) / P(Word), combining prior class probability with word likelihood.' }
        ]
    },
    {
        id: '03',
        stage: 'stage1',
        name: 'Machine Learning',
        icon: '📊',
        summary: 'Supervised/Unsupervised learning, Regression, Classification, Trees/Random Forest/XGBoost, Cross-Validation, Feature Engineering & Scikit-Learn.',
        defaultPlaylists: [
            {
                title: 'CampusX — 100 Days of Machine Learning',
                url: 'https://www.youtube.com/playlist?list=PLKnIA16_Rmvbr7zKYQuBfsVkjoLcJgxHH',
                channelName: 'CampusX'
            }
        ],
        docs: [],
        syllabus: [
            'Supervised vs Unsupervised vs Reinforcement learning paradigms',
            'Linear Regression, Ridge/Lasso regularization, Logistic Regression',
            'Bias-Variance tradeoff, overfitting vs underfitting, learning curves',
            'Feature engineering: scaling, one-hot/target encoding, imputation, pipelines',
            'Decision Trees, Random Forest, Gradient Boosting & XGBoost',
            'SVM, k-NN, Naive Bayes & Clustering (k-Means, DBSCAN, PCA)',
            'Cross-Validation, Precision/Recall/F1, ROC-AUC, Hyperparameter tuning'
        ],
        tasks: [
            'Build an end-to-end Scikit-Learn Pipeline on a tabular dataset (train/val/test split)',
            'Compare Logistic Regression, Random Forest, and XGBoost with 5-fold CV',
            'Perform error analysis using confusion matrix and SHAP/feature importances'
        ],
        interview: [
            { q: 'When would you choose Precision vs Recall vs F1 vs ROC-AUC?', a: 'Optimize Recall when false negatives are costly (cancer screening), Precision when false positives are costly (spam filter), and F1/PR-AUC for imbalanced classes.' },
            { q: 'Bagging vs Boosting — what is the core difference?', a: 'Bagging (Random Forest) trains parallel independent trees to reduce variance; Boosting (XGBoost) trains sequential trees correcting prior residuals to reduce bias.' }
        ]
    },
    {
        id: '04',
        stage: 'stage2',
        name: 'Deep Learning',
        icon: '🧠',
        summary: 'Perceptrons, MLPs, Activation & Loss Functions, Backpropagation, Optimizers, Regularization, CNNs & RNNs.',
        defaultPlaylists: [
            {
                title: 'CampusX — 100 Days of Deep Learning',
                url: 'https://www.youtube.com/playlist?list=PLKnIA16_RmvYuZauWaPlRTC54KxSNLtNn',
                channelName: 'CampusX'
            }
        ],
        docs: [],
        syllabus: [
            'Perceptrons, Multi-Layer Perceptrons (MLPs) & universal approximation',
            'Activation functions: ReLU, LeakyReLU, GELU, Sigmoid, Tanh, Softmax',
            'Loss functions: MSE, Binary Cross-Entropy, Categorical Cross-Entropy',
            'Backpropagation & vanishing/exploding gradients',
            'Optimizers: SGD, Momentum, RMSprop, Adam, AdamW & LR schedulers',
            'Regularization: Dropout, BatchNorm, LayerNorm, Weight Decay, Early Stopping',
            'CNNs (convolution, pooling, ResNet) & RNNs/LSTMs/GRUs'
        ],
        tasks: [
            'Train an MLP on MNIST/Fashion-MNIST and experiment with optimizers & BatchNorm',
            'Build a CNN image classifier with data augmentation and inspect failure cases',
            'Compare Dropout + Weight Decay impact on train vs validation loss curves'
        ],
        interview: [
            { q: 'Why did ReLU and residual connections solve vanishing gradients?', a: 'ReLU keeps derivative = 1 for positive inputs (unlike Sigmoid saturating near 0), and residual skips let gradients flow directly backwards unimpeded.' },
            { q: 'BatchNorm vs LayerNorm — why do Transformers prefer LayerNorm?', a: 'BatchNorm normalizes across the batch dimension (sensitive to batch size and sequence padding); LayerNorm normalizes per token across features.' }
        ]
    },
    {
        id: '05',
        stage: 'stage2',
        name: 'PyTorch',
        icon: '🔥',
        summary: 'Tensors, Autograd, nn.Module, Dataset/DataLoader, Training/Eval loops, GPU training & Checkpointing.',
        defaultPlaylists: [],
        docs: [{ title: 'PyTorch Official Tutorials', url: 'https://pytorch.org/tutorials/' }],
        syllabus: [
            'Tensors, dtypes, shapes, views/reshape, device placement (CPU/CUDA)',
            'Autograd computation graph, backward(), zero_grad(), torch.no_grad()',
            'Custom models using nn.Module, nn.Sequential & parameter inspection',
            'Custom Dataset & DataLoader (batching, shuffling, collate_fn)',
            'Clean training & evaluation loop (model.train() vs model.eval())',
            'Mixed precision (AMP), gradient clipping & checkpoint saving/loading'
        ],
        tasks: [
            'Write a clean modular PyTorch training script with train/val loops and early stopping',
            'Save and resume model + optimizer state_dict checkpoints cleanly',
            'Debug tensor shape mismatches using hooks/asserts inside forward()'
        ],
        interview: [
            { q: 'Why must we call optimizer.zero_grad() each step in PyTorch?', a: 'PyTorch accumulates gradients in .grad buffers by default (useful for gradient accumulation across micro-batches); omitting zero_grad() sums stale gradients.' },
            { q: 'What does model.eval() change compared to torch.no_grad()?', a: 'model.eval() switches Dropout/BatchNorm to inference behavior; torch.no_grad() disables autograd graph construction to save memory and compute.' }
        ]
    },
    {
        id: '06',
        stage: 'stage2',
        name: 'Neural Networks From Scratch',
        icon: '⚙️',
        summary: 'Build micrograd/autograd, MLP, backprop, bigram/char models, and mini-GPT from scratch in pure Python/NumPy & PyTorch.',
        defaultPlaylists: [
            {
                title: 'Andrej Karpathy — Neural Networks: Zero to Hero',
                url: 'https://youtube.com/playlist?list=PLAqhIrjkxbuWI23v9cThsA9GvCAUhRvKZ',
                channelName: 'Andrej Karpathy'
            }
        ],
        docs: [],
        syllabus: [
            'Scalar autograd engine (micrograd): Value class & topological backprop',
            'MLP & binary classifier built purely on micrograd',
            'Character-level language model (makemore): Bigram -> MLP -> WaveNet',
            'BatchNorm & gradient flow diagnostics (activations/gradients histograms)',
            'Building GPT (nanoGPT) from scratch: self-attention, residual blocks, LM head',
            'BPE tokenizer basics & training loop stability'
        ],
        tasks: [
            'Implement micrograd Value class supporting +, *, tanh, relu, and backward()',
            'Train a character-level mini-GPT on your own text corpus and sample output',
            'Verify manual gradients against PyTorch autograd using numerical gradient checks'
        ],
        interview: [
            { q: 'Walk through how causal self-attention works from input tensor (B, T, C) to output.', a: 'Project X to Q, K, V; compute scaled dot product (QK^T)/sqrt(d_k); apply lower-triangular -inf mask; softmax; multiply by V.' }
        ]
    },
    {
        id: '07',
        stage: 'stage3',
        name: 'NLP',
        icon: '💬',
        summary: 'Tokenization, Embeddings, Word2Vec, TF-IDF, Sequence Models & Attention mechanism.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'Text preprocessing, normalization, stemming vs lemmatization',
            'Bag-of-Words, n-grams & TF-IDF representations',
            'Word2Vec (CBOW/Skip-gram), GloVe & semantic vector arithmetic',
            'Subword tokenization: BPE, WordPiece, SentencePiece',
            'Seq2Seq encoder-decoder models & Bahdanau/Luong attention'
        ],
        tasks: [
            'Build a TF-IDF + Logistic Regression sentiment classifier baseline',
            'Visualize embedding clusters using PCA/t-SNE',
            'Implement a simple BPE tokenizer in Python from scratch'
        ],
        interview: [
            { q: 'Why did subword tokenization (BPE) replace word-level vocabularies?', a: 'Handles out-of-vocabulary words, morphology, and rare terms cleanly while keeping vocabulary size bounded (~32k–128k tokens).' }
        ]
    },
    {
        id: '08',
        stage: 'stage3',
        name: 'Transformers',
        icon: '⚡',
        summary: 'Self-Attention, Multi-Head Attention, Positional Encoding, Encoder/Decoder architecture & Hugging Face ecosystem.',
        defaultPlaylists: [],
        docs: [{ title: 'Hugging Face NLP Course', url: 'https://huggingface.co/learn/nlp-course' }],
        syllabus: [
            'Scaled Dot-Product Attention & Multi-Head Self-Attention',
            'Positional Encoding: Sinusoidal vs Learned vs RoPE',
            'Encoder-only (BERT), Decoder-only (GPT/Llama), Encoder-Decoder (T5)',
            'KV Caching & Flash Attention intuition for fast inference',
            'Hugging Face transformers, datasets, tokenizers & AutoModel APIs'
        ],
        tasks: [
            'Implement Multi-Head Causal Self-Attention in PyTorch with mask verification',
            'Fine-tune a small BERT/DistilBERT classifier via Hugging Face Trainer',
            'Benchmark inference latency with and without KV cache'
        ],
        interview: [
            { q: 'Why do we divide QK^T by sqrt(d_k) before softmax?', a: 'As d_k grows, dot products grow in variance, pushing softmax into flat saturation regions with vanishing gradients.' },
            { q: 'How does KV caching speed up autoregressive generation?', a: 'Caches past keys/values instead of recomputing them for every generated token, reducing per-step work from O(T^2) to O(T).' }
        ]
    },
    {
        id: '09',
        stage: 'stage3',
        name: 'LLMs',
        icon: '🤖',
        summary: 'Pretraining, Tokenizers, Inference, Sampling/Temperature, Prompt Engineering, Structured Outputs & Evaluation.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'LLM lifecycle: Pretraining -> SFT -> Alignment (RLHF/DPO)',
            'Decoding strategies: Greedy, Temperature, Top-k, Top-p, Repetition Penalty',
            'Context windows, token budgets & cost/latency estimation',
            'Prompt engineering: few-shot, chain-of-thought, system instructions',
            'Structured outputs (JSON Schema / Pydantic validation) & tool schemas',
            'LLM Evaluation: deterministic checks, LLM-as-a-judge, golden datasets'
        ],
        tasks: [
            'Build a Pydantic-validated structured extractor using an LLM API',
            'Compare greedy vs temperature=0.7 vs top_p=0.9 outputs on reasoning tasks',
            'Write a 20-case eval harness measuring accuracy, schema validity & latency'
        ],
        interview: [
            { q: 'Explain Temperature vs Top-p sampling.', a: 'Temperature rescales logits before softmax (sharp vs flat distribution); Top-p samples only from the smallest token set summing to probability p.' }
        ]
    },
    {
        id: '10',
        stage: 'stage3',
        name: 'RAG',
        icon: '🔎',
        summary: 'Chunking, Embeddings, Vector DBs, Hybrid Search, Reranking, Evaluation with RAGAS & Production RAG pipelines.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'Document ingestion, parsing (PDF/Markdown/HTML) & metadata tagging',
            'Chunking strategies: fixed, recursive, semantic, parent-child',
            'Embedding models & Vector DBs (pgvector, Qdrant, Chroma, FAISS)',
            'Hybrid search: BM25 lexical + dense vector + Reciprocal Rank Fusion',
            'Cross-encoder reranking & query rewriting / HyDE',
            'Grounded citations, hallucination mitigation & RAGAS evaluation'
        ],
        tasks: [
            'Build a PDF/Markdown RAG pipeline with citations using FastAPI + Vector DB',
            'Compare dense-only vs hybrid search (BM25 + vector) recall@5',
            'Evaluate faithfulness, answer relevance, and context precision with RAGAS'
        ],
        interview: [
            { q: 'How do you diagnose whether a RAG failure is retrieval or generation?', a: 'Inspect retrieved chunks first: if the answer is absent, fix chunking/embeddings/hybrid search; if present, tighten prompting, reranking, or context order.' }
        ]
    },
    {
        id: '11',
        stage: 'stage3',
        name: 'Fine-Tuning',
        icon: '🎛️',
        summary: 'LoRA, QLoRA, PEFT, SFT, DPO/RLHF basics, Dataset curation & Benchmarking.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'When to prompt vs RAG vs Fine-Tune',
            'Dataset curation, formatting (chat templates), deduplication & quality checks',
            'LoRA (low-rank matrices A, B, alpha, rank r) & target modules',
            'QLoRA: 4-bit NF4 quantization + double quantization + paged optimizers',
            'SFT (Supervised Fine-Tuning) & DPO/RLHF alignment fundamentals',
            'Benchmarking before vs after fine-tuning & catastrophic forgetting'
        ],
        tasks: [
            'Curate a clean 500-example instruction JSONL dataset',
            'Run a QLoRA fine-tuning experiment on a small open-weights model (Colab/GPU)',
            'Compare base vs fine-tuned model on a held-out eval set'
        ],
        interview: [
            { q: 'Why does LoRA reduce VRAM and trainable parameters so dramatically?', a: 'Freezes base weights W and learns a low-rank update ΔW = BA where r << d, slashing optimizer state and gradient memory.' }
        ]
    },
    {
        id: '12',
        stage: 'stage4',
        name: 'Agentic AI',
        icon: '🕸️',
        summary: 'Tool Calling, ReAct, Planning, Multi-Agent orchestration, LangGraph & Guardrails.',
        defaultPlaylists: [
            {
                title: 'CampusX — Agentic AI using LangGraph',
                url: 'https://www.youtube.com/playlist?list=PLKnIA16_RmvYsvB8qkUQuJmJNuiCUJFPL',
                channelName: 'CampusX'
            },
            {
                title: 'LangChain Official — LangGraph (Python)',
                url: 'https://www.youtube.com/playlist?list=PLfaIDFEXuae16n2TWUkKq5PgJ0w6Pkwtg',
                channelName: 'LangChain'
            }
        ],
        docs: [
            { title: 'LangChain / LangGraph Python Docs', url: 'https://docs.langchain.com/oss/python/learn' }
        ],
        syllabus: [
            'Function / Tool calling schemas, execution loops & error recovery',
            'ReAct pattern (Thought -> Action -> Observation) & structured planning',
            'LangGraph fundamentals: State, Nodes, Edges, Conditional Routing, Checkpointers',
            'Human-in-the-loop (interrupts, approvals) & durable execution',
            'Multi-agent architectures: supervisor, router, handoffs & parallel fan-out',
            'Guardrails: max steps, schema validation, prompt-injection defense'
        ],
        tasks: [
            'Build a LangGraph tool-calling agent with search + calculator + Python tools',
            'Add a human-in-the-loop approval step before sensitive tool execution',
            'Create a 2-agent Research + Critic workflow with bounded retries'
        ],
        interview: [
            { q: 'Why use a stateful graph like LangGraph over a raw while-loop agent?', a: 'Explicit state schemas, deterministic routing, cycle control, persistence/checkpointers, time-travel debugging, and clean human-in-the-loop pauses.' }
        ]
    },
    {
        id: '13',
        stage: 'stage4',
        name: 'AI Memory',
        icon: '🧩',
        summary: 'Short-term context management, Long-term episodic/semantic memory, Vector+Graph memory & Personalization.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'Short-term memory: sliding window, summarization, token-budget compaction',
            'Long-term memory types: episodic, semantic, procedural',
            'Memory extraction, conflict resolution, forgetting/decay policies',
            'Vector + Graph hybrid memory architectures (entities, relations, timelines)',
            'Multi-user isolation, privacy & personalized retrieval scoring'
        ],
        tasks: [
            'Add persistent conversation summarization + Postgres checkpointer to an agent',
            'Build a user-preference memory extractor storing structured facts in Vector DB',
            'Test memory recall & contradiction updates across 3 simulated sessions'
        ],
        interview: [
            { q: 'How do you prevent stale or contradictory facts from polluting AI long-term memory?', a: 'Attach timestamps, confidence, and source turns; run upsert/supersede deduplication on write and rank by recency + relevance on read.' }
        ]
    },
    {
        id: '14',
        stage: 'stage4',
        name: 'Voice AI',
        icon: '🎙️',
        summary: 'STT with Whisper/Deepgram, TTS, Real-time streaming voice pipelines, VAD & Low-latency WebRTC voice agents.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'Audio fundamentals: sample rate, PCM/Opus, chunking, latency budgets',
            'Speech-to-Text (STT): Whisper, faster-whisper, Deepgram streaming',
            'Text-to-Speech (TTS): streaming synthesis, prosody & barge-in handling',
            'Voice Activity Detection (VAD) & endpointing / turn detection',
            'Real-time transport: WebSockets vs WebRTC voice pipelines'
        ],
        tasks: [
            'Build a local mic -> Whisper STT -> LLM -> TTS push-to-talk prototype',
            'Measure end-to-end TTFT (time to first audio byte) across pipeline stages',
            'Add VAD silence detection to trigger automatic turn completion'
        ],
        interview: [
            { q: 'How do you keep a voice agent responsive under ~800ms perceived latency?', a: 'Stream STT incrementally, trigger LLM immediately on VAD end-of-turn, stream sentence chunks to TTS, and use WebRTC for low-jitter audio.' }
        ]
    },
    {
        id: '15',
        stage: 'stage4',
        name: 'Multimodal AI',
        icon: '👁️',
        summary: 'Vision-Language Models, Document/OCR pipelines & Image+Audio+Text reasoning.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'CLIP / contrastive vision-language embeddings',
            'Vision-Language Models (VLMs): image patching, projection & prompting',
            'Document AI & OCR pipelines (tables, layouts, charts, PDFs)',
            'Combining text, image & audio inputs in unified agent workflows'
        ],
        tasks: [
            'Build a screenshot/receipt analyzer returning structured JSON via a VLM',
            'Parse a complex PDF with tables/charts into searchable RAG chunks',
            'Combine voice query + image upload in one multimodal FastAPI endpoint'
        ],
        interview: [
            { q: 'How do Vision-Language Models process an image alongside text tokens?', a: 'A vision encoder (e.g., ViT) splits the image into patches, projects embeddings into the LLM token space via an adapter, and feeds them into shared attention.' }
        ]
    },
    {
        id: '16',
        stage: 'stage5',
        name: 'MLOps / LLMOps',
        icon: '📈',
        summary: 'Experiment tracking, Model Registry, Prompt versioning, Observability/Tracing, Eval pipelines & Cost/Latency monitoring.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'Experiment tracking & model versioning (MLflow / W&B basics)',
            'Prompt versioning, config management & rollback strategy',
            'LLM tracing & observability (LangSmith / OpenTelemetry / Phoenix)',
            'Automated CI eval suites & regression gates',
            'Token cost accounting, latency p50/p95 tracking & fallback routing'
        ],
        tasks: [
            'Instrument your RAG/Agent app with step-by-step tracing and latency logs',
            'Track token usage and estimated cost per request in PostgreSQL',
            'Run an automated golden-dataset eval script before prompt updates'
        ],
        interview: [
            { q: 'What metrics matter most when operating an LLM app in production?', a: 'TTFT, total p95 latency, tokens/cost per task, tool-call success rate, eval pass rate, groundedness/hallucination rate, and user feedback.' }
        ]
    },
    {
        id: '17',
        stage: 'stage5',
        name: 'Production AI',
        icon: '🚀',
        summary: 'FastAPI AI serving, Async streaming/SSE, Caching, Rate limiting, Dockerized deployment, Security & Guardrails.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'FastAPI async endpoints, SSE token streaming & cancellation',
            'Semantic & response caching, retries with exponential backoff',
            'Rate limiting, timeouts, circuit breakers & provider fallbacks',
            'Docker multi-stage builds, env secrets & health checks',
            'Security: prompt injection defense, PII redaction, tool permission scoping'
        ],
        tasks: [
            'Serve your LangGraph agent over FastAPI with SSE streaming responses',
            'Containerize backend + frontend + Postgres with docker-compose',
            'Add per-user rate limiting, request timeouts & safe fallback messages'
        ],
        interview: [
            { q: 'Why use SSE (Server-Sent Events) instead of WebSockets for LLM chat streaming?', a: 'LLM streaming is primarily unidirectional server-to-client over standard HTTP, making SSE simpler to proxy, authenticate, auto-reconnect, and scale.' }
        ]
    },
    {
        id: '18',
        stage: 'stage5',
        name: '━━━━━ AURA ━━━━━',
        icon: '👑',
        isCapstone: true,
        summary: 'Flagship Capstone Project: End-to-end personal Multimodal + Voice + Memory Agentic AI system deployed in production.',
        defaultPlaylists: [],
        docs: [],
        syllabus: [
            'Milestone 1: Architecture spec, repo structure, React + FastAPI + Postgres/pgvector setup',
            'Milestone 2: Core LangGraph agent with tool calling, structured state & guardrails',
            'Milestone 3: Production RAG + hybrid search + citations over personal docs',
            'Milestone 4: Persistent short-term + long-term episodic/semantic AI memory',
            'Milestone 5: Real-time Voice AI pipeline (STT -> Agent -> Streaming TTS + VAD)',
            'Milestone 6: Multimodal input support (vision/images + documents)',
            'Milestone 7: Tracing, eval harness, cost/latency dashboard & Docker deployment',
            'Milestone 8: Portfolio demo video, README, architecture diagram & interview defense deck'
        ],
        tasks: [
            'Draft AURA system architecture diagram & data flow spec in Notes',
            'Ship v1 MVP: Text + Memory + RAG + Tool Calling deployed live',
            'Ship v2 Flagship: Voice + Multimodal + Observability + Evaluation suite'
        ],
        interview: [
            { q: 'Walk me through AURA end-to-end: architecture, hardest bottleneck, and tradeoffs.', a: 'Prepare a crisp 2-minute overview covering FastAPI SSE backend, LangGraph orchestration, pgvector hybrid RAG, memory upsert logic, voice latency optimizations, and eval metrics.' }
        ]
    }
];
