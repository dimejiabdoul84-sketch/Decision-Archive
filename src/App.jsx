import { useState, useEffect } from 'react'
import './App.css'

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/$/, "")

const COLLEGE_TAGS = [
  "COLANIM",
  "COLBIOS",
  "COLCOMPS",
  "COLENDS",
  "COLPHYS",
  "COLAMRUD",
  "COLFHEC",
  "COLPLANT",
  "COLENG",
  "COLVET",
]

function App() {
  const [data, setData] = useState([])
  const [titleInput, setTitleInput] = useState("")
  const [typeInput, setTypeInput] = useState("Decision Extract")
  const [dateInput, setDateInput] = useState("")
  const [summaryInput, setSummaryInput] = useState("")
  const [token, setToken] = useState(localStorage.getItem("token") || "")
  const [role, setRole] = useState(localStorage.getItem("role") || "")
  const [usernameInput, setUsernameInput] = useState("")
  const [passwordInput, setPasswordInput] = useState("")
  const [fileInput, setFileInput] = useState(null)
  const [collegeInput, setCollegeInput] = useState(COLLEGE_TAGS[0])
  const [collegeFilter, setCollegeFilter] = useState("ALL")

  useEffect(() => {
    // Upload-only accounts must not fetch or see the archive.
    if (!token || role === "uploader") {
      return
    }

    fetch(API_URL + "/records", {
      headers: { "Authorization": "Bearer " + token },
    })
      .then((response) => {
        if (response.status === 401 || response.status === 403) {
          logout()
          return []
        }
        return response.json()
      })
      .then((result) => setData(Array.isArray(result) ? result : []))
      .catch(() => setData([]))
  }, [token, role])

  function login() {
    fetch(API_URL + "/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: usernameInput, password: passwordInput }),
    })
      .then((response) => response.json())
      .then((result) => {
        if (result.token) {
          localStorage.setItem("token", result.token)
          localStorage.setItem("role", result.role)
          setToken(result.token)
          setRole(result.role)
          setData([])
          setUsernameInput("")
          setPasswordInput("")
        } else {
          alert(result.error || "Wrong username or password")
        }
      })
      .catch(() => alert("Could not reach the server"))
  }

  function logout() {
    localStorage.removeItem("token")
    localStorage.removeItem("role")
    setToken("")
    setRole("")
    setData([])
  }

   function addRecord() {
    if (role !== "uploader" && (!titleInput || !dateInput)) {
      alert("Kindly fill in the title and date")
      return
    }

    console.log("File chosen:", fileInput)

    // Upload-only users submit a brand-new record + PDF/Word file; they never read existing records.
    if (role === "uploader") {
      if (!fileInput) {
        alert("Choose a PDF or Word file to upload")
        return
      }

      const formData = new FormData()
      formData.append("college", collegeInput)
      formData.append("file", fileInput)

      fetch(API_URL + "/submissions", {
        method: "POST",
        headers: { "Authorization": "Bearer " + token },
        body: formData,
      })
        .then((response) => {
          if (response.status === 401) {
            logout()
            alert("Your login has expired. Please log in again.")
            return null
          }
          if (response.status === 403) {
            alert("Only editors or uploaders can submit records")
            return null
          }
          return response.json()
        })
        .then((result) => {
          if (!result) return
          if (result.submitted) {
            alert("Well done!. Your file has been submitted to Senate and Admissions Unit.")
            setTitleInput("")
            setDateInput("")
            setSummaryInput("")
            setFileInput(null)
          } else {
            alert(result.error || "Could not submit record")
          }
        })
        .catch((error) => console.log("Could not submit:", error))
      return
    }

    const newRecord = {
      type: typeInput,
      title: titleInput,
      dateApproved: dateInput,
      summary: summaryInput,
    }

    fetch(API_URL + "/records", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token,
      },
      body: JSON.stringify(newRecord),
    })
      .then((response) => {
        if (response.status === 401) {
          logout()
          alert("Your login has expired. Please log in again.")
          return null
        }
        if (response.status === 403) {
          alert("Only editors can add records")
          return null
        }
        return response.json()
      })
      .then((savedRecord) => {
        if (!savedRecord) return

        if (!fileInput) {
          setData([...data, savedRecord])
          return
        }

        const formData = new FormData()
        formData.append("file", fileInput)

        return fetch(API_URL + "/records/" + savedRecord.id + "/file", {
          method: "POST",
          headers: { "Authorization": "Bearer " + token },
          body: formData,
        })
          .then((response) => response.json())
          .then((fileResult) => {
            if (fileResult.fileName) {
              setData([...data, { ...savedRecord, fileName: fileResult.fileName }])
            } else {
              alert("Record saved, but the file was not attached: " + (fileResult.error || "unknown error"))
              setData([...data, savedRecord])
            }
          })
      })
      .then(() => {
        setTitleInput("")
        setDateInput("")
        setSummaryInput("")
        setFileInput(null)
      })
      .catch((error) => console.log("Could not save:", error))
  }

  function deleteRecord(id) {
    fetch(API_URL + "/records/" + id, {
      method: "DELETE",
      headers: { "Authorization": "Bearer " + token },
    })
      .then((response) => {
        if (response.status === 401) {
          logout()
          alert("Your login has expired. Please log in again.")
          return null
        }
        if (response.status === 403) {
          alert("Only editors can delete records")
          return null
        }
        if (response.status === 404) {
          alert("Record not found")
          return null
        }
        return response.json()
      })
      .then((result) => {
        if (!result) return
        setData((current) => current.filter((r) => r.id !== id))
      })
      .catch((error) => {
        console.log("Could not delete:", error)
        alert("Could not delete record")
      })
  }

  function downloadFile(id, fileName) {
    fetch(API_URL + "/records/" + id + "/file", {
      headers: { "Authorization": "Bearer " + token },
    })
      .then((response) => {
        if (response.status === 401) {
          logout()
          throw new Error("Your login has expired. Please log in again.")
        }
        if (!response.ok) throw new Error("Could not download file")
        return response.blob()
      })
      .then((blob) => {
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = fileName || "file"
        document.body.appendChild(a)
        a.click()
        a.remove()
        URL.revokeObjectURL(url)
      })
      .catch((error) => {
        console.log("Could not download:", error)
        alert("Could not download file")
      })
  }

  const visibleRecords = data.filter((r) => {
    if (collegeFilter === "ALL") return true
    if (collegeFilter === "OTHER") return !r.college
    return r.college === collegeFilter
  })

  return (
    <>
      <h1>SENATE UNIT DECISIONS ARCHIVE</h1>

      {!token ? (
        <section>
          <h2>Staff login</h2>
          <input
            type="text"
            placeholder="Username"
            value={usernameInput}
            onChange={(e) => setUsernameInput(e.target.value)}
          />
          <input
            type="password"
            placeholder="Password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
          />
          <button onClick={login}>Log in</button>
        </section>
      ) : (
        <>
          <button type="button" onClick={logout}>Log out</button>

          <div className={role === "editor" ? "app-layout app-layout--editor" : "app-layout"}>
            {role !== "uploader" && (
              <section className="archive-section">
              <h2>Archive</h2>
              <div className="archive-toolbar">
                <label>
                  Filter by college
                  <select value={collegeFilter} onChange={(e) => setCollegeFilter(e.target.value)}>
                    <option value="ALL">All colleges</option>
                    {COLLEGE_TAGS.map((college) => (
                      <option key={college} value={college}>{college}</option>
                    ))}
                    <option value="OTHER">Decision Archive</option>
                  </select>
                </label>
                <span className="record-count">{visibleRecords.length} records</span>
              </div>

              {visibleRecords.length === 0 ? (
                <p className="empty-message">No records match this college.</p>
              ) : (
                <div className="record-list">
                  {visibleRecords.map((r) => (
                    <details key={r.id} className="record-card">
                      <summary>
                        <b>{r.college || r.type}</b>
                        <span>{r.title || r.fileName || "Untitled record"}</span>
                      </summary>
                      <div className="record-body">
                        {r.college && <div>College: {r.college}</div>}
                        {r.type && <div>Type: {r.type}</div>}
                        <div>Date Uploaded: {r.dateUploaded || "—"}</div>
                        {r.summary && <p className="record-summary">{r.summary}</p>}
                        {r.fileName && (
                          <div className="attachment">
                            Attached file: {r.fileName}{" "}
                            <button type="button" onClick={() => downloadFile(r.id, r.fileName)}>
                              Download
                            </button>
                          </div>
                        )}
                        {role === "editor" && (
                          <button type="button" className="danger" onClick={() => deleteRecord(r.id)}>
                            Delete
                          </button>
                        )}
                      </div>
                    </details>
                  ))}
                </div>
              )}
            </section>
          )}

          {(role === "editor" || role === "uploader") && (
            <section>
              {role === "uploader" ? (
                <>
                  <h2>Drop your file here</h2>
                  <label>
                    College tag{" "}
                    <select value={collegeInput} onChange={(e) => setCollegeInput(e.target.value)}>
                      {COLLEGE_TAGS.map((college) => (
                        <option key={college} value={college}>{college}</option>
                      ))}
                    </select>
                  </label>
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      const file = e.dataTransfer.files[0]
                      if (file) setFileInput(file)
                    }}
                  >
                    {fileInput ? fileInput.name : "Drop a PDF or Word file here"}
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={(e) => setFileInput(e.target.files[0] || null)}
                  />
                  <button type="button" onClick={() => addRecord()}>Upload</button>
                </>
              ) : (
                <>
                  <h2>Add New Record</h2>
                  <input
                    type="text"
                    placeholder="Enter title"
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                  />
                  <select value={typeInput} onChange={(e) => setTypeInput(e.target.value)}>
                    <option value="Decision Extract">Decision Extract</option>
                    <option value="Promotion">Promotion</option>
                    <option value="Academic Calendar">Academic Calendar</option>
                    <option value="Committee of Deans Matters">Committee of Deans Matters</option>
                    <option value="Appointment of Subcommittees">Appointment of Subcommittees</option>
                  </select>
                  <input
                    type="date"
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                  />
                  <textarea
                    placeholder="Enter summary"
                    value={summaryInput}
                    onChange={(e) => setSummaryInput(e.target.value)}
                  />
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={(e) => setFileInput(e.target.files[0] || null)}
                  />
                  <button type="button" onClick={() => addRecord()}>Add Record</button>
                </>
              )}
            </section>
          )}
          </div>
        </>
      )}
    </>
  )
}

export default App