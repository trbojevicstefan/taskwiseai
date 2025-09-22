
import { extractTasksFromChat, extractTasksPrompt } from './extract-tasks';

// Mock the prompt function at the module level
jest.mock('./extract-tasks', () => ({
  ...jest.requireActual('./extract-tasks'), // Import and retain default exports
  extractTasksPrompt: jest.fn(), // Mock the named export 'extractTasksPrompt'
}));

describe('extractTasksFromChat', () => {

  // Get a typed reference to the mock
  const mockedExtractTasksPrompt = extractTasksPrompt as jest.Mock;

  beforeEach(() => {
    // Clear mock history before each test
    mockedExtractTasksPrompt.mockClear();
  });

  it('should process a simple message and return tasks', async () => {
    // Set up the mock to return a resolved value for this specific test
    mockedExtractTasksPrompt.mockResolvedValue({
      output: {
        chatResponseText: 'I have created a task for you.',
        sessionTitle: 'New Task Session',
        tasks: [
          {
            title: 'Buy milk',
            description: 'Get a gallon of whole milk.',
            priority: 'medium',
          },
        ],
        people: [],
      },
    });

    const input = {
      message: 'I need to buy milk',
      isFirstMessage: true,
      requestedDetailLevel: 'medium' as const,
    };

    // The function under test
    const result = await extractTasksFromChat(input);

    // Assertions
    expect(result.chatResponseText).toBe('I have created a task for you.');
    expect(result.sessionTitle).toBe('New Task Session');
    expect(result.tasks).toHaveLength(1);
    expect(result.tasks[0].title).toBe('Buy milk');
    expect(result.people).toEqual([]);

    // Verify the prompt was called correctly by the flow
    expect(mockedExtractTasksPrompt).toHaveBeenCalledWith({
      ...input,
      existingTasksJSON: undefined, // Ensure this is explicitly undefined for this test case
    });
  });

  it('should filter out tasks with invalid titles', async () => {
    // Set up a different mock response for this test
    mockedExtractTasksPrompt.mockResolvedValue({
      output: {
        chatResponseText: 'I processed your request.',
        tasks: [
          { title: 'Valid Task' },
          { title: '' }, // Invalid empty title
          { title: ' ' }, // Invalid whitespace title
          { title: '1.' }, // Invalid simple list marker
          { title: 'a)' }, // Invalid simple list marker
          { title: 'Another valid one' },
        ],
        people: [],
      },
    });
    
    const input = { message: 'Some request', isFirstMessage: false, requestedDetailLevel: 'medium' as const };
    const result = await extractTasksFromChat(input);

    // Assertions
    expect(result.tasks).toHaveLength(2);
    expect(result.tasks[0].title).toBe('Valid Task');
    expect(result.tasks[1].title).toBe('Another valid one');
  });
});
