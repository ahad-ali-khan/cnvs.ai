export type ConsoleLog = {
    level: 'log' | 'error' | 'warn';
    message: string;
    timestamp: number;
};

export type LogEntry = {
    type: 'log' | 'error' | 'warn';
    content: string;
    timestamp: number;
};

export type Annotation = {
    selector: string;
    text: string;
    tagName: string;
};

export type Edge = {
    id: string;
    fromId: string;
    toId: string;
    annotations: Annotation[];
};
