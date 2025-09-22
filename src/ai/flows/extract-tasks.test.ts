
import { extractTasksFromChat, extractTasksPrompt } from './extract-tasks';

// This line is the key change. We are telling Jest to replace the
// 'extractTasksPrompt' export from the module with a Jest mock function.
jest.mock('./extract-tasks', () => ({
  // First, we import all the actual implementations from the module.
  ...jest.requireActual('./extract-tasks'),
  // Then, we overwrite the 'extractTasksPrompt' export with our mock.
  extractTasksPrompt: jest.fn(),
}));

describe('extractTasksFromChat', () => {
  // Get a typed reference to the mocked function.
  // This allows TypeScript to know it's a Jest mock.
  const mockedExtractTasksPrompt = extractTasksPrompt as jest.Mock;

  beforeEach(() => {
    // Clear any previous mock implementations and call history before each test.
    mockedExtractTasksPrompt.mockClear();
  });

  it('should process a simple message and return tasks', async () => {
    // For this test, we tell the mock to return a specific, resolved value
    // when it's called. This simulates a successful AI response.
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

    // The function under test. This will now call our MOCKED extractTasksPrompt
    // instead of the real Genkit AI prompt.
    const result = await extractTasksFromChat(input);

    // Assertions to ensure the function processed the mock data correctly.
    expect(result.chatResponseText).toBe('I have created a task for you.');
    expect(result.sessionTitle).toBe('New Task Session');
    expect(result.tasks).toHaveLength(1);
    expect(result.tasks[0].title).toBe('Buy milk');
    expect(result.people).toEqual([]);

    // Verify that our function called the AI prompt with the correct data.
    expect(mockedExtractTasksPrompt).toHaveBeenCalledWith({
      ...input,
      existingTasksJSON: undefined,
    });
  });

  it('should filter out tasks with invalid titles', async () => {
    // Set up a different mock response for this specific test case.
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
    
    // The function under test.
    const result = await extractTasksFromChat(input);

    // Assertions: Check that the invalid tasks were filtered out by our business logic.
    expect(result.tasks).toHaveLength(2);
    expect(result.tasks[0].title).toBe('Valid Task');
    expect(result.tasks[1].title).toBe('Another valid one');
  });
});
